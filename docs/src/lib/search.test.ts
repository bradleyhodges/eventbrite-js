import { describe, expect, it } from "vitest";
import { docsSearchOptions, referenceSearchData } from "./search";

describe("docs search options", () => {
    it("uses the static client for the exported search index", () => {
        expect(docsSearchOptions.from).toBe("/api/search");
    });

    it("indexes native fields and endpoints without indexing example data", () => {
        const markdown = [
            "## events.list() [#eventslist]",
            "`GET /venues/{venue_id}/events/`",
            "- `start_date.range_start` (string, optional)",
            "```json",
            "- `ignore_this`",
            "```",
            "## GET `/events/{event_id}/` [#events-get]",
            "- `event_id` (string, required)",
            "- `start_date.range_start` (string, optional)",
        ].join("\n");

        expect(referenceSearchData(markdown)).toEqual({
            headings: [
                { id: "eventslist", content: "events.list()" },
                { id: "events-get", content: "GET /events/{event_id}/" },
            ],
            contents: [
                {
                    heading: "eventslist",
                    content: "GET /venues/{venue_id}/events/",
                },
                { heading: "eventslist", content: "start_date.range_start" },
                { heading: "events-get", content: "event_id" },
            ],
        });
    });
});
