import assert from "node:assert/strict";
import { test } from "node:test";
import type { EventsApi } from "@bradleyhodges/eventbrite-js";
import * as sdk from "@bradleyhodges/eventbrite-js";

// The compiler must reject missing values as well as declarations for type-only services
const runtime = {
    createClient: sdk.createClient,
    createOAuth: sdk.createOAuth,
    EventbriteError: sdk.EventbriteError,
    isEventbriteFailure: sdk.isEventbriteFailure,
    keys: sdk.keys,
    unwrapEventbritePageResult: sdk.unwrapEventbritePageResult,
    unwrapEventbriteResult: sdk.unwrapEventbriteResult,
} satisfies Record<keyof typeof sdk, unknown>;

test("the public values match the package declarations", () => {
    // Check require directly because transpiling a namespace import can add a default key
    const loaded: typeof sdk =
        typeof require === "function"
            ? require("@bradleyhodges/eventbrite-js")
            : sdk;
    assert.deepEqual(Object.keys(loaded).sort(), Object.keys(runtime).sort());
    for (const value of Object.values(runtime))
        assert.equal(typeof value, "function");
});

test("a typed service works through the installed entry point", async () => {
    const client = sdk.createClient({
        token: "synthetic-account",
        fetch: async () => Response.json({ id: "42" }),
    });

    // A service class remains usable as a type without exposing its constructor
    const events: EventsApi = client.events;
    const result = await events.get({
        event: "42",
        headers: { "X-Test": "consumer" },
    });
    assert.equal(sdk.unwrapEventbriteResult(result).id, "42");

    const invalid = await events.get({ event: "../invalid" });
    assert.ok(sdk.isEventbriteFailure(invalid));
    assert.ok(invalid.error instanceof sdk.EventbriteError);
});
