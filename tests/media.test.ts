import assert from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "../src";

const API = "https://www.eventbriteapi.com/v3/media/";
const GRANT = {
    upload_url: "https://s3.amazonaws.com/eventbrite-uploader-incoming-prod/",
    upload_method: "POST",
    upload_data: {
        AWSAccessKeyId: "synthetic-id",
        key: "sample-key",
        "x-amz-Signature": "sample-signature",
        policy: "sample-policy",
    },
    file_parameter_name: "image_file",
    upload_token: "single-use-grant",
};
const CROP = { top_left: { x: 0, y: 1 }, width: 1280, height: 640 };
const IMAGE = {
    id: "42",
    url: "https://example.org/image.png",
    crop_mask: CROP,
    edge_color_set: false,
};
const UPLOAD = {
    type: "image-event-logo",
    file: new Blob(["sample"], { type: "image/png" }),
    filename: "logo.png",
    crop_mask: CROP,
} as const;

/** Record network attempts at the Fetch boundary without making a live upload. */
const setup = (...responses: Response[]) => {
    const calls: { url: string; options: RequestInit }[] = [];
    const client = createClient({
        token: "synthetic-token",
        fetch: async (url, options = {}) => {
            calls.push({ url: String(url), options });
            const response = responses.shift();
            if (!response) throw new Error("Unexpected media request");
            return response;
        },
    });
    return { media: client.media, calls };
};

test("media lookup and manual registration preserve Eventbrite fields", async () => {
    const { media, calls } = setup(
        Response.json(IMAGE),
        Response.json(GRANT),
        Response.json({ image: IMAGE }),
    );
    const image = await media.get({ media: "42", width: 80, height: 40 });
    assert.deepEqual(image, {
        data: IMAGE,
        error: null,
        count: null,
        meta: null,
    });
    assert.equal(calls[0]?.url, `${API}42/?width=80&height=40`);

    const grant = await media.prepareUpload({ type: UPLOAD.type });
    assert.deepEqual(grant.data, GRANT);
    const registered = await media.completeUpload({
        upload_token: GRANT.upload_token,
    });
    assert.deepEqual(registered.data, IMAGE);
    assert.deepEqual(JSON.parse(String(calls[2]?.options.body)), {
        upload_token: GRANT.upload_token,
    });
});

test("invalid identifiers and blank upload tokens return failures without network calls", async () => {
    const { media, calls } = setup();
    const lookup = await media.get({ media: "../orders" });
    const registration = await media.completeUpload({ upload_token: " " });
    assert.equal(lookup.error?.code, "VALIDATION_ERROR");
    assert.equal(registration.error?.code, "VALIDATION_ERROR");
    assert.equal(calls.length, 0);
});

test("upload forwards signed form fields exactly and isolates account headers", async () => {
    const { media, calls } = setup(
        Response.json(GRANT),
        new Response(null, { status: 204 }),
        Response.json(IMAGE),
    );
    const result = await media.upload({
        ...UPLOAD,
        headers: { "X-Account": "private" },
    });
    assert.deepEqual(result.data, IMAGE);
    assert.deepEqual(
        calls.map(({ url, options }) => [url, options.method]),
        [
            [`${API}upload/?type=image-event-logo`, "GET"],
            [GRANT.upload_url, "POST"],
            [`${API}upload/`, "POST"],
        ],
    );

    // Both API calls carry the bearer but the transfer must not
    for (const call of [calls[0], calls[2]]) {
        const headers = new Headers(call?.options.headers);
        assert.equal(headers.get("authorization"), "Bearer synthetic-token");
        assert.equal(headers.get("x-account"), "private");
    }

    const transfer = calls[1]?.options;
    assert.equal(transfer?.credentials, "omit");
    assert.equal(transfer?.redirect, "error");
    assert.equal(transfer?.headers, undefined);
    const form = transfer?.body;
    assert.ok(form instanceof FormData);
    assert.deepEqual(
        [...form.keys()],
        [...Object.keys(GRANT.upload_data), GRANT.file_parameter_name],
    );
    for (const [name, value] of Object.entries(GRANT.upload_data))
        assert.equal(form.get(name), value);

    const file = form.get(GRANT.file_parameter_name);
    assert.ok(file instanceof File);
    assert.equal(file.name, UPLOAD.filename);
    assert.equal(await file.text(), "sample");
    assert.deepEqual(JSON.parse(String(calls[2]?.options.body)), {
        upload_token: GRANT.upload_token,
        crop_mask: CROP,
    });
});

test("upload rejects malformed grants and untrusted file destinations before transfer", async () => {
    for (const invalid of [
        { upload_data: { key: {} } },
        { upload_data: { image_file: "collision" } },
        { upload_token: "" },
        { upload_method: "GET" },
        { upload_url: "invalid" },
    ]) {
        const { media, calls } = setup(Response.json({ ...GRANT, ...invalid }));
        const result = await media.upload(UPLOAD);
        assert.equal(result.error?.code, "INVALID_UPLOAD_GRANT");
        assert.equal(calls.length, 1);
    }

    for (const upload_url of [
        "https://s3.amazonaws.com/unrelated-bucket/",
        "https://www.eventbrite.com.example.org/",
        "https://someone@www.eventbrite.com/upload/",
        "http://www.eventbrite.com/upload/",
        "blob:https://www.eventbrite.com/some-id",
    ]) {
        const { media, calls } = setup(Response.json({ ...GRANT, upload_url }));
        const result = await media.upload(UPLOAD);
        assert.equal(result.error?.code, "INVALID_UPLOAD_DESTINATION");
        assert.equal(calls.length, 1);
    }
});

test("transient failures at any upload stage stop the workflow without replay", async () => {
    const grant = {
        ...GRANT,
        upload_url: "https://www.eventbrite.com/upload/",
    };
    for (const stage of [1, 2, 3]) {
        const responses = [
            Response.json(grant),
            new Response(),
            Response.json(IMAGE),
        ];
        responses[stage - 1] = new Response("temporarily unavailable", {
            status: 503,
        });
        const { media, calls } = setup(...responses);
        const result = await media.upload(UPLOAD);
        assert.equal(result.error?.status, 503);
        assert.equal(result.error?.attempts, 1);
        assert.equal(result.data, null);
        assert.equal(calls.length, stage);
    }
});

test("a cancelled transfer cannot register an image or expose signed details", async () => {
    const controller = new AbortController();
    let requests = 0;
    const client = createClient({
        token: "synthetic-token",
        fetch: async () => {
            if (++requests === 1) return Response.json(GRANT);
            controller.abort(new Error(GRANT.upload_token));
            throw controller.signal.reason;
        },
    });
    const result = await client.media.upload({
        ...UPLOAD,
        signal: controller.signal,
    });
    assert.equal(result.error?.code, "ABORTED");
    assert.equal(requests, 2);
    assert.equal(JSON.stringify(result).includes(GRANT.upload_token), false);
});

test("the per-call deadline aborts a stalled transfer without registration", async () => {
    let requests = 0;
    const client = createClient({
        token: "synthetic-token",
        fetch: async (_url, options) => {
            if (++requests === 1) return Response.json(GRANT);

            // Model a transfer that stays open until Fetch is cancelled
            const signal = options?.signal;
            assert.ok(signal);
            return new Promise<Response>((_, reject) => {
                signal.addEventListener("abort", () => reject(signal.reason), {
                    once: true,
                });
            });
        },
    });
    const result = await client.media.upload({ ...UPLOAD, timeoutMs: 10 });
    assert.equal(result.error?.code, "TIMEOUT");
    assert.equal(requests, 2);
});

test("registration errors preserve diagnostics without exposing the upload token", async () => {
    const { media } = setup(
        Response.json(
            {
                error: "INVALID_UPLOAD_TOKEN",
                error_description: `Expired grant ${GRANT.upload_token}`,
            },
            { status: 400 },
        ),
    );
    const result = await media.completeUpload({
        upload_token: GRANT.upload_token,
    });
    assert.equal(result.error?.code, "INVALID_UPLOAD_TOKEN");
    assert.equal(result.error?.description, "Expired grant [redacted]");
    assert.equal(JSON.stringify(result).includes(GRANT.upload_token), false);
});

test("an invalid image response is a service failure", async () => {
    const { media } = setup(Response.json({ id: "42" }));
    const result = await media.get({ media: "42" });
    assert.equal(result.error?.code, "INVALID_RESPONSE");
    assert.equal(result.data, null);
});
