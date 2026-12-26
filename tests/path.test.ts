import assert from "node:assert/strict";
import { test } from "node:test";
import { path } from "../src/request";

test("resource IDs occupy exactly one unescaped route segment", () => {
    const event = "evt_42";
    assert.equal(path`/events/${event}/`, "/events/evt_42/");
    for (const invalid of ["", "a/b", "../", "a%2fb", "a#b", "a?token=x"])
        assert.throws(() => path`/events/${invalid}/`, TypeError);
});
