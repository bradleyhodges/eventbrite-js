import assert from "node:assert/strict";
import { test } from "node:test";
import {
    type AttendeeListOptions,
    createClient,
    EventbriteError,
    type EventListOptions,
    type Expand,
    type OrderListOptions,
    unwrapEventbriteResult,
} from "../src";

const event = "MY_EVENT_ID";

test("explicit credentials stay with the client for service and raw requests", async () => {
    const original = process.env.EVENTBRITE_PRIVATE_TOKEN;
    const requests: Request[] = [];
    const fetch: typeof globalThis.fetch = async (url, init) => {
        requests.push(new Request(url, init));
        return Response.json({ id: "123" });
    };
    try {
        delete process.env.EVENTBRITE_PRIVATE_TOKEN;
        const auth = { privateToken: "test-owner" };
        const owner = createClient({ auth, fetch });
        auth.privateToken = "changed";

        // Bind a second account while the server has its own default credential
        process.env.EVENTBRITE_PRIVATE_TOKEN = "server-default";
        const connected = createClient({
            auth: { accessToken: "connected-user" },
            baseUrl: "https://example.org/v3",
            fetch,
        });
        const user = await owner.users.me();
        assert.equal(user.error, null);
        assert.equal(user.data.id, "123");
        await connected.request("GET", "/users/me/");
        await owner.request("GET", "/users/me/");
        await connected.users.me();

        assert.deepEqual(
            requests.map((request) => [
                request.url,
                request.headers.get("authorization"),
            ]),
            [
                [
                    "https://www.eventbriteapi.com/v3/users/me/",
                    "Bearer test-owner",
                ],
                ["https://example.org/v3/users/me/", "Bearer connected-user"],
                [
                    "https://www.eventbriteapi.com/v3/users/me/",
                    "Bearer test-owner",
                ],
                ["https://example.org/v3/users/me/", "Bearer connected-user"],
            ],
        );
    } finally {
        if (original === undefined) delete process.env.EVENTBRITE_PRIVATE_TOKEN;
        else process.env.EVENTBRITE_PRIVATE_TOKEN = original;
    }
});

test("an invalid or ambiguous auth option never selects the server account", () => {
    const original = process.env.EVENTBRITE_PRIVATE_TOKEN;
    try {
        process.env.EVENTBRITE_PRIVATE_TOKEN = "server-default";
        // Exercise plain JavaScript callers that bypass the credential union
        for (const config of [
            { auth: undefined },
            { auth: null },
            { auth: {} },
            { auth: { apiKey: "app-id" } },
            { auth: { privateToken: " " } },
            { auth: { accessToken: undefined } },
            { auth: { accessToken: "bad token" } },
            { auth: { privateToken: "owner", accessToken: "user" } },
            { token: "owner", auth: { accessToken: "user" } },
        ])
            assert.throws(
                () => Reflect.apply(createClient, undefined, [config]),
                TypeError,
            );
    } finally {
        if (original === undefined) delete process.env.EVENTBRITE_PRIVATE_TOKEN;
        else process.env.EVENTBRITE_PRIVATE_TOKEN = original;
    }
});

test("one authenticated request returns the native attendee, nested expansion and custom keys", async () => {
    const row = {
        id: "7000000000000000023",
        _type: "attendee",
        resource_uri:
            "https://www.eventbriteapi.com/v3/events/MY_EVENT_ID/attendees/7000000000000000023/",
        event_id: event,
        order_id: "888",
        ticket_class_id: "345",
        created: "2026-01-20T09:20:00Z",
        changed: "2026-02-01T09:20:00Z",
        profile: {
            first_name: "Sam",
            last_name: "Smith",
            addresses: { home: { address_1: "1 Example Road" } },
        },
        checked_in: false,
        cancelled: false,
        refunded: false,
        status: "Attending",
        order: {
            id: "888",
            costs: {
                gross: {
                    currency: "AUD",
                    display: "A$20.00",
                    value: 2000,
                    major_value: "20.00",
                },
            },
        },
        survey_responses: {
            mixed_Key: 1,
            mixedKey: 2,
            ["__proto__"]: { unsafe: true },
        },
    };
    const calls: Request[] = [];
    const client = createClient({
        token: "user",
        fetch: async (input, init) => {
            calls.push(new Request(input, init));
            return Response.json({
                attendees: [row],
                pagination: {
                    object_count: 123,
                    page_number: 1,
                    page_count: 3,
                    page_size: 50,
                },
            });
        },
    });
    const { data, error, count, meta } = await client.attendees.list({
        event,
        limit: 50,
        changed_since: "2026-01-01T00:00:00Z",
        expand: ["order"],
    });
    assert.equal(error, null);
    assert.equal(data[0]?.profile.first_name, "Sam");
    assert.equal(data[0]?.order?.costs?.gross.major_value, "20.00");
    assert.deepEqual(data, [row]);
    assert.equal(count, 123);
    assert.equal(meta.hasMore, true);
    assert.equal(Object.hasOwn(Object.prototype, "unsafe"), false);
    assert.equal(calls.length, 1);
    assert.equal(
        calls[0]?.url,
        "https://www.eventbriteapi.com/v3/events/MY_EVENT_ID/attendees/?changed_since=2026-01-01T00%3A00%3A00Z&expand=order",
    );
});

test("the event alias supports v1 arrays and v2 maps without lookups or fallback calls", async () => {
    const urls: URL[] = [];
    const client = createClient({
        token: "owner",
        fetch: async (input) => {
            urls.push(new URL(String(input)));
            return Response.json({
                id: event,
                logo: { id: "12", url: "https://images.example/logo" },
                venue: null,
            });
        },
    });
    assert.equal(client.event, client.events);
    const result = await client.event.get({
        event,
        expand: ["logo", "venue", "organizer"],
    });
    assert.deepEqual(result, {
        data: {
            id: event,
            logo: { id: "12", url: "https://images.example/logo" },
            venue: null,
        },
        count: null,
        error: null,
        meta: null,
    });
    assert.equal(unwrapEventbriteResult(result).organizer, undefined);
    await client.orders.get({
        order: "777",
        expand: { order: ["event", "attendees"], event: "venue" },
    });
    assert.equal(urls.length, 2);
    assert.equal(urls[0]?.pathname, "/v3/events/MY_EVENT_ID/");
    assert.equal(urls[0]?.searchParams.get("expand"), "logo,venue,organizer");
    assert.equal(
        urls[1]?.search,
        "?expand.order=event%2Cattendees&expand.event=venue",
    );
});

test("scopes, incremental filters, identifiers and expansion paths are checked in JavaScript", async () => {
    let calls = 0;
    const client = createClient({
        token: "owner",
        fetch: async () => {
            calls++;
            return Response.json({});
        },
    });
    for (const input of [
        { organization: "1", event },
        { event, team: "1", status: "attending" },
        { team: "1" },
        { organization: "1", status: "unpaid" },
        { event, last_item_seen: 0 },
        { event, changedSince: "today" },
        { event: "../users" },
    ]) {
        const result = await client.attendees.list(
            input as AttendeeListOptions,
        );
        assert.ok(result.error instanceof EventbriteError);
    }
    for (const expand of [
        [],
        {},
        ["venu"],
        ["venue.invalid"],
        { unknown: "logo" },
    ]) {
        const result = await client.events.get({
            event,
            expand: expand as Expand<"event">,
        });
        assert.equal(result.error?.code, "INVALID_EXPANSION");
    }
    // Simulate values from an untyped caller, which must also fail at runtime
    const mixed: unknown = { organization: "o", venue: "v" };
    assert.ok((await client.events.list(mixed as EventListOptions)).error);
    const mixedOrders: unknown = { event, user: "x" };
    assert.ok(
        (await client.orders.list(mixedOrders as OrderListOptions)).error,
    );
    assert.equal(calls, 0);
});

test("draft writes preserve nested HTML, explicit false and null under a single event key", async () => {
    const bodies: unknown[] = [];
    const client = createClient({
        token: "test",
        fetch: async (input, init) => {
            bodies.push(await new Request(input, init).json());
            return Response.json({ id: "draft", status: "draft" });
        },
    });
    const input = {
        name: { html: "An <em>example</em>" },
        online_event: true,
        listed: false,
        venue_id: null,
        currency: "AUD",
        start: { timezone: "Australia/Perth", utc: "2030-02-12T01:00:00Z" },
        end: { timezone: "Australia/Perth", utc: "2030-02-12T03:00:00Z" },
    };
    const draft = await client.events.create({
        organization: "42",
        input,
        timeoutMs: 3000,
    });
    assert.equal(draft.data?.status, "draft");
    assert.deepEqual(bodies, [{ event: input }]);
});

test("version conflicts, declined expansions and malformed success bodies remain visible", async () => {
    const responses = [
        Response.json({ error: "VERSION_CONFLICT" }, { status: 409 }),
        Response.json({ error: "INVALID_EXPANSION" }, { status: 400 }),
        new Response(null, { status: 204 }),
        Response.json([]),
    ];
    const client = createClient({
        token: "test",
        fetch: async () => responses.shift() ?? Response.error(),
    });
    const conflict = await client.structuredContent.set({
        event,
        version: 7,
        input: { modules: [] },
    });
    assert.equal(conflict.error?.status, 409);
    assert.equal(
        (await client.event.get({ event, expand: ["logo"] })).error?.code,
        "INVALID_EXPANSION",
    );
    for (let i = 0; i < 2; i++)
        assert.equal(
            (await client.events.get({ event })).error?.code,
            "INVALID_RESPONSE",
        );
    assert.equal(responses.length, 0);
});
test("invalid searches, irrelevant v2 groups and missing refund reasons make no request", async () => {
    let calls = 0;
    const client = createClient({
        token: "test",
        fetch: async () => {
            calls++;
            return Response.json({});
        },
    });
    assert.equal(
        (await client.teams.search({ event, term: " " })).error?.code,
        "INVALID_FILTER",
    );
    const input: unknown = { order: "O", input: {} };
    assert.equal(
        (
            await client.orders.refund(
                input as Parameters<typeof client.orders.refund>[0],
            )
        ).error?.code,
        "VALIDATION_ERROR",
    );
    for (const expand of [
        { discount: ["ticket_group"] },
        { event: null },
        { event: ["venue.name"] },
    ] as unknown[]) {
        const invalid = await client.event.get({
            event,
            expand: expand as Expand<"event">,
        });
        assert.equal(invalid.error?.code, "INVALID_EXPANSION");
    }
    assert.equal(calls, 0);
});
