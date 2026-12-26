import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { EventbriteError } from "../src/errors";
import { createRequest } from "../src/request";
import { createTransport } from "../src/transport";
import type { RawOptions } from "../src/types";
import { EVENTBRITE_SDK_VERSION } from "../src/version";

const TOKEN = "synthetic/token+value=";
const API = "https://www.eventbriteapi.com/v3";
const READ = {
    url: `${API}/users/me/`,
    method: "GET",
    headers: new Headers(),
    credentials: [],
} as const;

test("owner and connected accounts cannot select each other's credentials", async () => {
    const oldToken = process.env.EVENTBRITE_PRIVATE_TOKEN;
    const oldKey = process.env.EVENTBRITE_API_KEY;
    const headers = new Headers({ "X-Test": "one" });
    const fetch: typeof globalThis.fetch = async (_, options) =>
        Response.json(Object.fromEntries(new Headers(options?.headers)));
    try {
        // An owner token is sufficient, including when no OAuth app is configured
        process.env.EVENTBRITE_PRIVATE_TOKEN = "owner";
        delete process.env.EVENTBRITE_API_KEY;
        const owner = createRequest({ fetch });
        const connected = createRequest({ fetch, token: TOKEN });
        process.env.EVENTBRITE_PRIVATE_TOKEN = "another-owner";
        const [one, two] = await Promise.all([
            owner("GET", "/users/me/", { headers }),
            connected("GET", "/users/me/"),
        ]);
        const userAgent = `eventbrite-js/${EVENTBRITE_SDK_VERSION} (+https://docs.eventbrite.oss.bhodges.me; ${process.platform}; ${process.arch}) node/${process.versions.node}`;
        assert.deepEqual(one, {
            accept: "application/json",
            authorization: "Bearer owner",
            "user-agent": userAgent,
            "x-test": "one",
        });
        assert.deepEqual(two, {
            accept: "application/json",
            authorization: `Bearer ${TOKEN}`,
            "user-agent": userAgent,
        });
        assert.equal(headers.has("User-Agent"), false);
        assert.equal(headers.has("Authorization"), false);

        // An explicit disconnected account must never fall back to the owner
        for (const token of [undefined, "", " ", "invalid token"])
            assert.throws(() => createRequest({ token }), TypeError);
        assert.throws(
            () => createRequest({ baseUrl: "https://example.org/v3" }),
            TypeError,
        );
        delete process.env.EVENTBRITE_PRIVATE_TOKEN;
        assert.throws(() => createRequest({}), TypeError);
    } finally {
        if (oldToken === undefined) delete process.env.EVENTBRITE_PRIVATE_TOKEN;
        else process.env.EVENTBRITE_PRIVATE_TOKEN = oldToken;
        if (oldKey === undefined) delete process.env.EVENTBRITE_API_KEY;
        else process.env.EVENTBRITE_API_KEY = oldKey;
    }
});

test("invalid configuration fails at construction", () => {
    for (const baseUrl of [
        "http://example.org",
        "https://user@example.org/v3",
        "https://example.org/?a=b",
        "https://example.org/#hash",
        "invalid",
    ])
        assert.throws(
            () => createRequest({ token: TOKEN, baseUrl }),
            TypeError,
        );
    for (const retries of [-1, 1.5, 6])
        assert.throws(
            () => createRequest({ token: TOKEN, retries }),
            RangeError,
        );
    for (const timeoutMs of [0, 1.5, 2 ** 31])
        assert.throws(
            () => createRequest({ token: TOKEN, timeoutMs }),
            RangeError,
        );
});

test("invalid custom requests never reach Fetch", async () => {
    let calls = 0;
    const request = createRequest({
        token: TOKEN,
        fetch: async () => {
            calls++;
            return new Response();
        },
    });
    const invalid: [string, RawOptions?][] = [
        ["https://example.org/v3"],
        ["//example.org/v3"],
        ["/../orders/"],
        ["/%2e%2e/orders/"],
        ["/orders/#fragment"],
        ["/orders/?%61ccess_token=x"],
        ["/orders/", { params: { CLIENT_SECRET: TOKEN } }],
        ["/orders/", { headers: { AuthoriZation: "other" } }],
        ["/orders/", { headers: { Host: "example.org" } }],
        ["/orders/", { timeoutMs: -1 }],
        ["/orders/", { body: { event: "42" } }],
    ];
    for (const [path, options] of invalid)
        await assert.rejects(request("GET", path, options), {
            name: "EventbriteError",
            code: "VALIDATION_ERROR",
        });
    assert.equal(calls, 0);
});

test("custom paths, expansions and JSON retain native names and exact values", async () => {
    const calls: { url: URL; options: RequestInit }[] = [];
    const response = {
        data: [{ user_id: "42", unknown_value: false }],
        page_number: 1,
    };
    const request = createRequest({
        token: TOKEN,
        baseUrl: "https://example.org/proxy/v3/",
        fetch: async (url, options = {}) => {
            calls.push({ url: new URL(String(url)), options });
            return Response.json(response);
        },
    });
    const result = await request<typeof response>("GET", "/custom/?q=old", {
        params: {
            q: "a+b",
            attendee_ids: ["1", "2"],
            offset: 0,
            include_all: false,
            absent: undefined,
            unused: null,
        },
        expand: { event: ["logo", "venue"], order: "attendees.profile" },
    });
    assert.deepEqual(result, response);
    assert.equal(calls[0]?.url.pathname, "/proxy/v3/custom/");
    assert.deepEqual(Object.fromEntries(calls[0]?.url.searchParams ?? []), {
        q: "a+b",
        attendee_ids: "1,2",
        offset: "0",
        include_all: "false",
        "expand.event": "logo,venue",
        "expand.order": "attendees.profile",
    });

    const body = [{ online_event: false, capacity: 0, logo_id: null }];
    await request("POST", "/custom/", { body, expand: ["venue", "logo"] });
    assert.equal(calls[1]?.url.searchParams.get("expand"), "venue,logo");
    assert.equal(calls[1]?.options.body, JSON.stringify(body));
    assert.equal(
        new Headers(calls[1]?.options.headers).get("content-type"),
        "application/json",
    );
    assert.equal(calls[1]?.options.redirect, "manual");
    assert.equal(calls[1]?.options.credentials, "omit");
});

test("raw responses are caller-owned and successful formats are read exactly once", async () => {
    const raw = new Response("Hello", { headers: { "X-Trace": "42" } });
    const responses = [
        raw,
        new Response("one"),
        new Response("two"),
        new Response("three"),
        new Response(null, { status: 204 }),
        new Response(""),
    ];
    const request = createRequest({
        token: TOKEN,
        fetch: async () => responses.shift() ?? new Response("no more"),
    });
    const result = await request("GET", "/files/", { responseType: "raw" });
    assert.equal(result, raw);
    assert.equal(result.bodyUsed, false);
    assert.equal(result.headers.get("X-Trace"), "42");
    assert.equal(await result.text(), "Hello");
    assert.equal(
        await request("GET", "/files/", { responseType: "text" }),
        "one",
    );
    const blob = await request("GET", "/files/", { responseType: "blob" });
    assert.equal(await blob.text(), "two");
    const binary = await request("GET", "/files/", {
        responseType: "arrayBuffer",
    });
    assert.equal(new TextDecoder().decode(binary), "three");
    assert.equal(await request("HEAD", "/files/"), undefined);
    assert.equal(await request("POST", "/orders/1/refund/"), undefined);
});

test("typed errors expose safe diagnostics and native field paths without reflected secrets", async () => {
    const password = "team password";
    const uploadToken = "upload-grant";
    const request = createRequest({
        token: TOKEN,
        fetch: async () =>
            Response.json(
                {
                    error: "ARGUMENTS_ERROR",
                    error_description: `Rejected ${TOKEN} or ${encodeURIComponent(TOKEN)}`,
                    error_detail: {
                        ARGUMENTS_ERROR: {
                            "team.password": [
                                "Bad team+password",
                                password,
                                uploadToken,
                                12,
                            ],
                        },
                    },
                    other_details: { attendee: "private attendee" },
                },
                {
                    status: 400,
                    headers: {
                        "X-Request-Id": "req-1",
                        "X-Rate-Limit": "hidden 20/20 reset=60s",
                    },
                },
            ),
    });

    await assert.rejects(
        request("POST", "/custom/", {
            responseType: "raw",
            body: { team: { password }, upload_token: uploadToken },
        }),
        (error: unknown) => {
            assert.ok(error instanceof EventbriteError);
            assert.equal(error.code, "ARGUMENTS_ERROR");
            assert.equal(error.status, 400);
            assert.equal(error.requestId, "req-1");
            assert.equal(
                error.description,
                "Rejected [redacted] or [redacted]",
            );
            assert.deepEqual(error.argumentErrors, {
                "team.password": ["Bad [redacted]", "[redacted]", "[redacted]"],
            });
            assert.equal(error.attempts, 1);
            assert.equal(error.retryAfterMs, undefined);
            assert.doesNotMatch(
                JSON.stringify(error),
                /hidden|private attendee/,
            );
            return true;
        },
    );
});

test("exponential retries apply jitter to each repeatable request independently", async () => {
    for (const method of ["GET", "HEAD", "OPTIONS"] as const) {
        let attempts = 0;
        const delays: number[] = [];
        const send = createTransport(
            {
                fetch: async () => {
                    attempts++;
                    if (attempts === 1)
                        throw new TypeError("network unavailable");
                    if (attempts <= 3)
                        return new Response("unavailable", { status: 503 });
                    return Response.json({ id: "123" });
                },
            },
            3,
            {
                now: Date.now,
                random: () => 0.25,
                pause: async (delay) => {
                    delays.push(delay);
                },
            },
        );
        assert.deepEqual(await send({ ...READ, method }), { id: "123" });
        assert.deepEqual(delays, [188, 375, 750]);
        assert.equal(attempts, 4);
    }
});

test("server delays, HTTP dates and exhausted rate buckets govern retries", async () => {
    const now = Date.UTC(2030, 0, 1);
    const headers: HeadersInit[] = [
        { "Retry-After": "3", "X-Rate-Limit": "secret 10/10 reset=7s" },
        { "Retry-After": new Date(now + 4_000).toUTCString() },
        {
            "X-Rate-Limit":
                "a 10/10 reset=2s b 20/20 reset=9s c 5/10 reset=300s",
        },
        { "Retry-After": "11" },
    ];
    const delays: number[] = [];
    const send = createTransport(
        {
            fetch: async () =>
                Response.json(
                    { error: "RATE_LIMITED" },
                    { status: 429, headers: headers.shift() },
                ),
        },
        5,
        {
            now: () => now,
            random: () => 0,
            pause: async (delay) => {
                delays.push(delay);
            },
        },
    );
    await assert.rejects(send(READ), {
        code: "RATE_LIMITED",
        status: 429,
        attempts: 4,
        retryAfterMs: 11_000,
    });
    assert.deepEqual(delays, [3_000, 4_000, 9_000]);
});

test("malformed Retry-After values cannot bypass a rate-limit reset", async () => {
    for (const header of [
        "0.5",
        "-1",
        "+2",
        "1, 2",
        "2020-01-01",
        "Fri, 31 Feb 2023 00:00:00 GMT",
        "not a date",
    ]) {
        const request = createRequest({
            token: TOKEN,
            fetch: async () =>
                Response.json(
                    { error: "RATE_LIMITED" },
                    {
                        status: 429,
                        headers: {
                            "Retry-After": header,
                            "X-Rate-Limit": "bucket 10/10 reset=30s",
                        },
                    },
                ),
        });

        // The exhausted bucket exceeds the automatic retry budget
        await assert.rejects(request("GET", "/users/me/"), {
            attempts: 1,
            retryAfterMs: 30_000,
            status: 429,
        });
    }
});

test("retry timing accepts HTTP dates and falls back to jitter for invalid values", async () => {
    const now = Date.UTC(2030, 0, 1);
    const headers = [
        "Tue, 01 Jan 2030 00:00:01 GMT",
        "Tuesday, 01-Jan-30 00:00:02 GMT",
        "Tue Jan  1 00:00:03 2030",
        "Mon, 31 Dec 2029 23:59:59 GMT",
        "1.5",
    ];
    const delays: number[] = [];
    const send = createTransport(
        {
            fetch: async () => {
                const value = headers.shift();
                if (!value) return Response.json({ id: "ok" });
                return new Response(null, {
                    status: 503,
                    headers: { "Retry-After": value },
                });
            },
        },
        5,
        {
            now: () => now,
            random: () => 0,
            pause: async (delay: number) => {
                delays.push(delay);
            },
        },
    );

    assert.deepEqual(await send(READ), { id: "ok" });
    assert.deepEqual(delays, [1_000, 2_000, 3_000, 0, 2_000]);
});

test("only transient HTTP errors consume the configured retry budget", async () => {
    for (const status of [
        302, 400, 401, 403, 404, 408, 429, 500, 501, 502, 503, 504,
    ]) {
        let calls = 0;
        const request = createRequest({
            token: TOKEN,
            fetch: async () => {
                calls++;
                return Response.json(
                    { error: "NETWORK_ERROR" },
                    {
                        status,
                        headers: {
                            "Retry-After": "0",
                            Location: "https://example.org",
                        },
                    },
                );
            },
        });
        const attempts = [408, 429, 500, 502, 503, 504].includes(status)
            ? 3
            : 1;
        await assert.rejects(request("GET", "/events/123/"), {
            attempts,
            status,
        });
        assert.equal(calls, attempts);
    }
    const invalid = createRequest({
        token: TOKEN,
        fetch: async () => new Response("<html>"),
    });
    await assert.rejects(invalid("GET", "/users/me/"), {
        code: "INVALID_RESPONSE",
        attempts: 1,
        status: 200,
    });
});

test("custom writes are never retried, including when an idempotency header is present", async () => {
    let calls = 0;
    const request = createRequest({
        token: TOKEN,
        fetch: async () => {
            calls++;
            throw new TypeError("connection lost");
        },
    });
    for (const method of ["POST", "PUT", "DELETE", "PATCH"] as const)
        await assert.rejects(
            request(method, "/events/123/", {
                headers: { "Idempotency-Key": "key" },
            }),
            {
                code: "NETWORK_ERROR",
                attempts: 1,
            },
        );
    assert.equal(calls, 4);
});

test("caller cancellation before a request or during backoff prevents another attempt", async () => {
    const controller = new AbortController();
    let calls = 0;
    const request = createRequest({
        token: TOKEN,
        fetch: async () => {
            calls++;
            setImmediate(() => controller.abort("private reason"));
            return new Response("busy", {
                status: 503,
                headers: { "retry-after": "10" },
            });
        },
    });
    await assert.rejects(
        request("GET", "/users/me/", {
            signal: AbortSignal.abort("private reason"),
        }),
        {
            code: "ABORTED",
            attempts: 0,
        },
    );
    await assert.rejects(
        request("GET", "/users/me/", { signal: controller.signal }),
        {
            code: "ABORTED",
            attempts: 1,
        },
    );
    assert.equal(calls, 1);
});

test("deadlines cover body reads, clear after success and distinguish caller aborts", async () => {
    let attempts = 0;
    let completedSignal: AbortSignal | null | undefined;
    const controller = new AbortController();
    const send = createTransport(
        {
            fetch: async (_, options) => {
                attempts++;
                const signal = options?.signal;
                if (attempts === 2) {
                    completedSignal = signal;
                    return Response.json({ id: "ok" });
                }

                // Simulate a Fetch response that has headers and a pending body read
                return new Response(
                    new ReadableStream({
                        start(stream) {
                            signal?.addEventListener(
                                "abort",
                                () => stream.error(signal.reason),
                                { once: true },
                            );
                            if (attempts === 3)
                                setImmediate(() =>
                                    controller.abort("sensitive reason"),
                                );
                        },
                    }),
                );
            },
        },
        1,
        {
            now: Date.now,
            random: () => 0,
            pause: async () => {},
        },
    );
    assert.deepEqual(await send({ ...READ, timeoutMs: 10 }), { id: "ok" });
    assert.equal(attempts, 2);
    await sleep(20);
    assert.equal(completedSignal?.aborted, false);
    await assert.rejects(send({ ...READ, signal: controller.signal }), {
        code: "ABORTED",
        attempts: 1,
    });
    assert.equal(attempts, 3);
});

test("a successful response racing with cancellation cannot mask the abort", async () => {
    const controller = new AbortController();
    const request = createRequest({
        token: TOKEN,
        fetch: async () => {
            controller.abort("sensitive reason");
            return Response.json({ id: "obsolete" });
        },
    });
    await assert.rejects(
        request("GET", "/users/me/", { signal: controller.signal }),
        {
            name: "EventbriteError",
            code: "ABORTED",
            attempts: 1,
        },
    );
});
