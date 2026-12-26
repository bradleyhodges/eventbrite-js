import assert from "node:assert/strict";
import { test } from "node:test";
import { EventbriteError } from "../src/errors";
import { createOAuth } from "../src/oauth";

const APP = { clientId: "synthetic-app", clientSecret: "synthetic secret+" };
const REDIRECT = "https://example.org/callback?account=1";
const CODE = "synthetic/code+";
const GRANT = {
    access_token: "granted-token",
    token_type: "bearer",
    expires_in: 3600,
};

/** Fail locally if a callback-only test ever tries to redeem a grant. */
const unexpectedExchange = async (): Promise<never> => {
    throw new Error("Unexpected token exchange.");
};

test("server OAuth sends one form-encoded exchange for the exact authorised redirect", async () => {
    const calls: { url: string; options: RequestInit }[] = [];
    const oauth = createOAuth({
        ...APP,
        fetch: async (url, options = {}) => {
            calls.push({ url: String(url), options });
            return Response.json(GRANT);
        },
    });
    const expected = oauth.authorize(REDIRECT);
    assert.notEqual(expected.state, oauth.authorize(REDIRECT).state);
    const url = new URL(expected.url);
    assert.equal(
        url.origin + url.pathname,
        "https://www.eventbrite.com/oauth/authorize",
    );
    assert.deepEqual(Object.fromEntries(url.searchParams), {
        client_id: APP.clientId,
        redirect_uri: REDIRECT,
        response_type: "code",
        state: expected.state,
    });
    const callback = new URL(REDIRECT);
    callback.searchParams.append("state", expected.state);
    callback.searchParams.append("code", CODE);
    assert.deepEqual(await oauth.complete(callback, expected), GRANT);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.url, "https://www.eventbrite.com/oauth/token");
    const options = calls[0]?.options;
    assert.equal(options?.method, "POST");
    assert.equal(options?.redirect, "manual");
    const headers = new Headers(options?.headers);
    assert.equal(headers.has("Authorization"), false);
    assert.equal(
        headers.get("Content-Type"),
        "application/x-www-form-urlencoded",
    );
    assert.deepEqual(
        Object.fromEntries(new URLSearchParams(String(options?.body))),
        {
            grant_type: "authorization_code",
            client_id: APP.clientId,
            client_secret: APP.clientSecret,
            redirect_uri: REDIRECT,
            code: CODE,
        },
    );
});

test("an implicit grant accepts query or fragment delivery and rejects ambiguous fields", async () => {
    const oauth = createOAuth({
        clientId: APP.clientId,
        fetch: unexpectedExchange,
    });
    for (const delivery of ["#", "&"]) {
        const expected = oauth.authorize(REDIRECT, "token");
        const url = `${REDIRECT}${delivery}state=${expected.state}&access_token=granted-token&token_type=bearer&expires_in=3600`;
        assert.deepEqual(await oauth.complete(url, expected), GRANT);
    }
    const expected = oauth.authorize(REDIRECT, "token");
    const callback = `${REDIRECT}&state=${expected.state}&access_token=ok`;
    await assert.rejects(
        oauth.complete(`${callback}#state=${expected.state}`, expected),
        { code: "INVALID_STATE" },
    );
    for (const extra of [
        "#access_token=other",
        "#code=other",
        "&expires_in=-1",
        "&expires_in=1.5",
        "&expires_in=9007199254740992",
    ])
        await assert.rejects(oauth.complete(callback + extra, expected), {
            code: "INVALID_OAUTH_RESPONSE",
        });
});

test("the callback must match a stored destination and state even when consent is denied", async () => {
    let calls = 0;
    const oauth = createOAuth({
        ...APP,
        fetch: async () => {
            calls++;
            return Response.json(GRANT);
        },
    });
    for (const location of [
        "http://example.org/callback",
        "https://user@example.org/callback",
        "https://example.org/callback#fragment",
        "https://example.org/?state=abc",
    ])
        assert.throws(() => oauth.authorize(location), TypeError);

    const expected = oauth.authorize(REDIRECT);
    const params = `state=${expected.state}&code=sample`;
    for (const url of [
        `https://other.org/callback?account=1&${params}`,
        `https://example.org/other?account=1&${params}`,
        `${REDIRECT}&account=2&${params}`,
        `https://example.org/callback?${params}`,
    ])
        await assert.rejects(oauth.complete(url, expected), {
            code: "INVALID_REDIRECT",
        });

    await assert.rejects(
        oauth.complete(`${REDIRECT}&state=wrong&error=access_denied`, expected),
        { code: "INVALID_STATE" },
    );
    await assert.rejects(
        oauth.complete(
            `${REDIRECT}&state=${expected.state}&error=access_denied`,
            expected,
        ),
        { code: "ACCESS_DENIED" },
    );
    for (const extra of [
        "&access_token=also",
        "&code=duplicate",
        "#code=fragment",
    ])
        await assert.rejects(
            oauth.complete(`${REDIRECT}&${params}${extra}`, expected),
            { code: "INVALID_OAUTH_RESPONSE" },
        );
    assert.equal(calls, 0);
});

test("invalid grant shapes and malformed token lifetimes fail closed", async () => {
    for (const value of [
        null,
        [],
        {},
        { access_token: "not valid" },
        { ...GRANT, expires_in: -1 },
        { ...GRANT, expires_in: 1.2 },
        { ...GRANT, expires_in: null },
    ]) {
        const oauth = createOAuth({
            ...APP,
            fetch: async () => Response.json(value),
        });
        await assert.rejects(oauth.exchangeCode(CODE, REDIRECT), {
            code: "INVALID_OAUTH_RESPONSE",
        });
    }
});

test("a one-use code never retries or leaks credentials in diagnostics", async () => {
    let calls = 0;
    const oauth = createOAuth({
        ...APP,
        fetch: async () => {
            calls++;
            return Response.json(
                {
                    error: "invalid_grant",
                    error_description: `${APP.clientSecret} ${encodeURIComponent(CODE)}`,
                },
                { status: 503, headers: { "Retry-After": "0" } },
            );
        },
    });
    await assert.rejects(
        oauth.exchangeCode(CODE, REDIRECT),
        (error: unknown) => {
            assert.ok(error instanceof EventbriteError);
            assert.equal(error.code, "invalid_grant");
            assert.equal(error.description, "[redacted] [redacted]");
            assert.equal(error.attempts, 1);
            return true;
        },
    );
    await assert.rejects(
        oauth.exchangeCode(CODE, REDIRECT, AbortSignal.abort()),
        { code: "ABORTED", attempts: 0 },
    );
    assert.equal(calls, 1);
});

test("an echoed token form cannot expose the client secret or code", async () => {
    const oauth = createOAuth({
        clientId: APP.clientId,
        clientSecret: "synthetic~secret! +",
        fetch: async (
            _input: RequestInfo | URL,
            init?: RequestInit,
        ): Promise<Response> =>
            Response.json(
                {
                    error: "invalid_grant",
                    // Echo the submitted bytes so the test follows the actual form encoding
                    error_description: String(init?.body),
                },
                { status: 400 },
            ),
    });

    await assert.rejects(
        oauth.exchangeCode("synthetic'code()", REDIRECT),
        (error: unknown): boolean => {
            assert.ok(error instanceof EventbriteError);
            assert.equal(error.code, "invalid_grant");
            const form = new URLSearchParams(error.description);
            assert.equal(form.get("client_secret"), "[redacted]");
            assert.equal(form.get("code"), "[redacted]");
            return true;
        },
    );
});

test("explicit OAuth credentials never borrow a secret from a different app", async () => {
    const previous = process.env.EVENTBRITE_CLIENT_SECRET;
    try {
        process.env.EVENTBRITE_CLIENT_SECRET = "different-app";
        const oauth = createOAuth({
            clientId: APP.clientId,
            fetch: unexpectedExchange,
        });
        await assert.rejects(oauth.exchangeCode(CODE, REDIRECT), TypeError);
        assert.throws(() => createOAuth({ clientId: " " }), TypeError);
    } finally {
        if (previous === undefined) delete process.env.EVENTBRITE_CLIENT_SECRET;
        else process.env.EVENTBRITE_CLIENT_SECRET = previous;
    }
});
