import assert from "node:assert/strict";
import { test } from "node:test";
import {
    type AttendeeListOptions,
    createClient,
    EventbriteError,
    isEventbriteFailure,
    unwrapEventbritePageResult,
    unwrapEventbriteResult,
} from "../src";

const options = { event: "MY_EVENT_ID", limit: 50 };
const page = (pagination: object, ...ids: string[]) => ({
    pagination,
    attendees: ids.map((id) => ({ id })),
});

/** Record the positions actually requested, independently of the pagination implementation. */
const fixture = (...responses: unknown[]) => {
    const calls: URL[] = [];
    const client = createClient({
        token: "example",
        retries: 0,
        fetch: async (input) => {
            calls.push(new URL(String(input)));
            const reply = responses.shift();
            if (reply === undefined)
                return Response.json(
                    { error: "UNEXPECTED_REQUEST" },
                    { status: 400 },
                );
            return reply instanceof Response ? reply : Response.json(reply);
        },
    });
    return { client, calls, attendees: client.attendees };
};

/** A plausible final page is short even though the requested size is supported. */
const numbered = () =>
    [1, 2, 3].map((n) =>
        page(
            {
                object_count: 123,
                page_number: n,
                page_size: 50,
                page_count: 3,
                has_more_items: n < 3,
            },
            ...Array.from({ length: n === 3 ? 23 : 50 }, (_, i) =>
                String((n - 1) * 50 + i + 1),
            ),
        ),
    );

test("list exposes a single array and the total number of matches", async () => {
    const { attendees, calls } = fixture(...numbered());
    const result = await attendees.list(options);
    assert.equal(result.error, null);
    assert.equal(result.count, 123);
    assert.equal(result.data.length, 50);
    assert.deepEqual(result.meta, {
        total: 123,
        page: 1,
        pageCount: 3,
        limit: 50,
        hasMore: true,
        continuation: null,
    });
    assert.deepEqual(calls.map(String), [
        "https://www.eventbriteapi.com/v3/events/MY_EVENT_ID/attendees/",
    ]);
    assert.equal(unwrapEventbriteResult(result), result.data);
    assert.equal(unwrapEventbritePageResult(result), result);
});

test("collection, checkpointing and streaming preserve the same 123 rows in order", async () => {
    const { attendees, calls } = fixture(
        ...numbered(),
        ...numbered(),
        ...numbered(),
    );
    const all = await attendees.iterate(options);
    assert.equal(all.error, null);
    assert.equal(all.count, 123);
    assert.equal(all.meta.pagesFetched, 3);
    assert.deepEqual(
        all.data,
        numbered().flatMap((response) => response.attendees),
    );
    const rows = [];
    for await (const checkpoint of attendees.pages(options))
        rows.push(...checkpoint.data);
    assert.deepEqual(rows, all.data);
    const streamed = [];
    for await (const row of attendees.stream(options)) streamed.push(row);
    assert.deepEqual(streamed, all.data);
    assert.deepEqual(
        calls.map((url) => url.searchParams.get("page")),
        [null, "2", "3", null, "2", "3", null, "2", "3"],
    );
});

test("a streaming consumer can stop without fetching another page", async () => {
    const { attendees, calls } = fixture(...numbered());
    const stream = attendees.stream(options);
    assert.equal(calls.length, 0);
    for await (const row of stream) if (row.id === "10") break;
    assert.equal(calls.length, 1);
});

test("an implicit first page cannot skip rows, but a cursor can resume later", async () => {
    const second = page(
        { page_number: 2, page_count: 2, object_count: 51, page_size: 50 },
        "51",
    );
    const { attendees, calls } = fixture(second, second, second, second);

    // Callers must not see the final page as a complete export
    const result = await attendees.iterate(options);
    assert.equal(result.error?.code, "INVALID_PAGINATION");
    assert.equal(result.data, null);
    await assert.rejects(attendees.stream(options).next(), {
        code: "INVALID_PAGINATION",
    });

    // Resume from the same position with either supported checkpoint
    const numbered = await attendees.list({ ...options, page: 2 });
    const resumed = await attendees.list({
        ...options,
        continuation: "resume",
    });
    assert.deepEqual(numbered.data, second.attendees);
    assert.deepEqual(resumed.data, second.attendees);
    assert.equal(calls.length, 4);
});

test("page validation uses the position sent even if the caller reuses the options", async () => {
    const { attendees } = fixture(page({ page_number: 1, page_count: 2 }, "1"));
    const input = { ...options, page: 1 };
    const result = attendees.list(input);
    input.page = 2;
    assert.equal((await result).meta?.page, 1);
});

test("lazy exports retain their filters, expansions and headers from creation", async () => {
    for (const read of ["pages", "stream"] as const) {
        const requests: Request[] = [];
        const { attendees } = createClient({
            token: "example",
            fetch: async (
                input: RequestInfo | URL,
                init?: RequestInit,
            ): Promise<Response> => {
                const position = requests.push(new Request(input, init));
                return Response.json(
                    page(
                        { page_number: position, page_count: 2 },
                        String(position),
                    ),
                );
            },
        });

        // Cover both flat paths and grouped expansions, including nested arrays
        const ids = ["1", "2"];
        const fields: ("event" | "order")[] = ["event"];
        const headers = new Headers({ "X-Export": "original" });
        const grouped = { attendee: fields };
        const reader = attendees[read]({
            ...options,
            attendee_ids: ids,
            expand: read === "pages" ? grouped : fields,
            headers,
        });

        // Reuse the original options both before consumption and between pages
        assert.equal(requests.length, 0);
        ids.push("3");
        fields.push("order");
        headers.set("X-Export", "changed");
        await reader.next();
        ids.splice(0, 2);
        grouped.attendee = ["order"];
        headers.delete("X-Export");
        await reader.next();

        assert.equal(requests.length, 2);
        const key = read === "pages" ? "expand.attendee" : "expand";
        for (const request of requests) {
            const params = new URL(request.url).searchParams;
            assert.equal(params.get("attendee_ids"), "1,2");
            assert.equal(params.get(key), "event");
            assert.equal(request.headers.get("X-Export"), "original");
        }
    }
});

test("invalid headers preserve lazy iterator failures and collection results", async () => {
    const { attendees, calls } = fixture();
    const input = { ...options, headers: { "bad header": "invalid" } };
    const pages = attendees.pages(input);
    await assert.rejects(pages.next(), { code: "VALIDATION_ERROR" });
    assert.equal(
        (await attendees.iterate(input)).error?.code,
        "VALIDATION_ERROR",
    );
    assert.equal(calls.length, 0);
});

test("opaque cursors take priority and preserve filters, expansions and zero values", async () => {
    const { attendees, calls } = fixture(
        page(
            {
                page_number: 4,
                object_count: 123,
                has_more_items: true,
                continuation: "a+&b=",
            },
            "first",
        ),
        page({ continuation: "next" }),
        page(
            { continuation: "ignored", has_more_items: false, page_count: 19 },
            "last",
        ),
    );
    const result = await attendees.iterate({
        ...options,
        page: 4,
        expand: ["order.event.venue"],
        changed_since: "2026-01-01T00:00:00Z",
        last_item_seen: 0,
    });
    assert.equal(result.error, null);
    assert.deepEqual(result.data, [{ id: "first" }, { id: "last" }]);
    assert.equal(result.meta.total, 123);
    assert.equal(result.meta.hasMore, false);
    assert.equal(result.meta.continuation, null);
    assert.deepEqual(
        calls.map(({ searchParams }) => Object.fromEntries(searchParams)),
        [
            { page: "4" },
            { continuation: "a+&b=" },
            { continuation: "next" },
        ].map((position) => ({
            ...position,
            expand: "order.event.venue",
            changed_since: "2026-01-01T00:00:00Z",
            last_item_seen: "0",
        })),
    );
});

test("a bounded collection reports a resumable final position and the known total", async () => {
    const { attendees, calls } = fixture(
        page({ object_count: 9, continuation: "resume" }, "1"),
        page({ has_more_items: false }, "2"),
    );
    const partial = await attendees.iterate({ ...options, maxPages: 1 });
    assert.equal(partial.error, null);
    assert.equal(calls.length, 1);
    assert.equal(partial.count, 9);
    assert.equal(partial.meta.pagesFetched, 1);
    assert.ok(partial.meta.continuation);
    const final = await attendees.iterate({
        ...options,
        continuation: partial.meta.continuation,
    });
    assert.equal(final.count, null);
    assert.deepEqual(final.data, [{ id: "2" }]);
    assert.equal(calls[1]?.search, "?continuation=resume");
});

test("nullable webhook pagination uses the page count and stops after the empty page", async () => {
    const { client, calls } = fixture({
        webhooks: [],
        pagination: {
            object_count: 0,
            continuation: null,
            has_more_items: null,
            page_count: 1,
            page_number: 1,
            page_size: 50,
        },
    });
    const result = await client.webhooks.iterate({
        organization: "100000001234",
    });
    assert.equal(result.error, null);
    assert.equal(result.count, 0);
    assert.deepEqual(result.data, []);
    assert.equal(result.meta.hasMore, false);
    assert.equal(result.meta.pagesFetched, 1);
    assert.equal(calls.length, 1);
});

test("zero, unavailable totals and flat metadata remain distinct", async () => {
    for (const total of [undefined, 0, 123]) {
        const response = { ...page({ object_count: total }), locale: "en_AU" };
        const { attendees } = fixture(response, response);
        for (const result of [
            await attendees.list(options),
            await attendees.iterate(options),
        ]) {
            assert.deepEqual(result.data, []);
            assert.equal(result.count, total ?? null);
            assert.equal(result.meta?.total, total ?? null);
            assert.equal(result.meta?.locale, "en_AU");
        }
    }
    const { client } = fixture({
        fee_rates: [{ id: "f" }],
        page_number: 1,
        page_count: 1,
        object_count: 1,
    });
    const rates = await client.pricing.feeRates({
        country: "AU",
        currency: "AUD",
    });
    assert.equal(rates.meta?.total, 1);
    assert.equal(rates.meta?.hasMore, false);
});

test("reject unsupported sizes and invalid positions before Fetch, including lazy helpers", async () => {
    const { attendees, calls } = fixture();
    for (const limit of [20, 0, 1.5, Infinity]) {
        const result = await attendees.list({ ...options, limit });
        assert.equal(result.error?.code, "UNSUPPORTED_PAGE_SIZE");
    }
    for (const position of [
        { page: 0 },
        { continuation: " " },
        { continuation: "token", page: 1 },
        { maxPages: -1 },
    ]) {
        const result = await attendees.iterate({
            ...options,
            ...position,
        } as AttendeeListOptions);
        assert.equal(result.error?.code, "INVALID_PAGINATION");
    }
    for (const items of [
        attendees.pages({ ...options, limit: 20 }),
        attendees.stream({ ...options, limit: 20 }),
    ])
        await assert.rejects(items.next(), { code: "UNSUPPORTED_PAGE_SIZE" });
    assert.equal(calls.length, 0);
});

test("variable sizes are sent once on every request and never truncate the response", async () => {
    const { client, calls } = fixture(
        {
            events: [{ id: "1" }, { id: "2" }],
            pagination: { page_count: 2, page_number: 1 },
        },
        { events: [], pagination: { page_count: 2, page_number: 2 } },
    );
    const result = await client.events.iterate({
        organization: "O",
        limit: 1,
        show_series_parent: false,
    });
    assert.equal(result.data?.length, 2);
    assert.deepEqual(
        calls.map(({ searchParams }) => [
            searchParams.get("page_size"),
            searchParams.get("show_series_parent"),
        ]),
        [
            ["1", "false"],
            ["1", "false"],
        ],
    );
});

test("a failed page discards aggregate data and throws from a stream after delivered rows", async () => {
    const failed = () =>
        Response.json({ error: "NOT_AUTHORIZED" }, { status: 403 });
    const first = page({ page_number: 1, page_count: 2 }, "1");
    const { attendees } = fixture(first, failed(), first, failed());
    const result = await attendees.iterate(options);
    assert.ok(isEventbriteFailure(result));
    assert.deepEqual(result, {
        data: null,
        error: result.error,
        count: null,
        meta: null,
    });
    assert.throws(() => unwrapEventbriteResult(result), EventbriteError);
    const reader = attendees.stream(options);
    assert.deepEqual((await reader.next()).value, { id: "1" });
    await assert.rejects(reader.next(), {
        code: "NOT_AUTHORIZED",
        status: 403,
    });
});

test("malformed pages and non-progressing cursors fail with bounded request counts", async () => {
    for (const responses of [
        [{}],
        [{ attendees: [null] }],
        [{ attendees: {} }],
        [{ attendees: [], pagination: null }],
        [page({ object_count: -1 })],
        [page({ page_size: "50" })],
        [page({ page_count: -1 })],
        [page({ has_more_items: true })],
        [page({ has_more_items: "true" })],
        [page({ continuation: [] })],
        [
            page({ page_number: 1, page_count: 2 }),
            page({ page_number: 1, page_count: 2 }),
        ],
        [
            page({ continuation: "A" }),
            page({ continuation: "B" }),
            page({ continuation: "A" }),
        ],
    ]) {
        const { attendees, calls } = fixture(...responses);
        const result = await attendees.iterate(options);
        assert.match(
            result.error?.code ?? "",
            /^INVALID_(PAGINATION|RESPONSE)$/,
        );
        assert.equal(calls.length, responses.length);
    }
    const { attendees } = fixture(page({ continuation: "start" }));
    assert.equal(
        (await attendees.iterate({ ...options, continuation: "start" })).error
            ?.code,
        "INVALID_PAGINATION",
    );
});

test("cancellation prevents another request or delivery of buffered rows", async () => {
    for (const read of ["pages", "stream"] as const) {
        const { attendees, calls } = fixture(...numbered());
        const controller = new AbortController();
        const items = attendees[read]({
            ...options,
            signal: controller.signal,
        });
        await items.next();
        controller.abort();
        await assert.rejects(items.next(), { code: "ABORTED" });
        assert.equal(calls.length, 1);
    }
});
test("inferred checkpoints and cursor to numbered transitions never repeat a page", async () => {
    const { attendees } = fixture(
        page({ page_count: 5 }, "a"),
        page({ page_number: 4, continuation: "next" }, "b"),
        page({ page_number: 4, has_more_items: true }, "b"),
    );
    const start = await attendees.iterate({ ...options, page: 3, maxPages: 1 });
    assert.equal(start.meta?.page, 3);
    assert.equal(start.meta?.hasMore, true);
    const duplicate = await attendees.iterate({ ...options, page: 4 });
    assert.equal(duplicate.error?.code, "INVALID_PAGINATION");
});
