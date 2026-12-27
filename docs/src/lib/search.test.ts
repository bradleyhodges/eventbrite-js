import { describe, expect, it } from "vitest";
import { docsSearchOptions, referenceSearchData } from "./search";

describe("docs search options", () => {
    it("uses the static client for the exported search index", () => {
        expect(docsSearchOptions.from).toBe("/api/search");
    });

    it("indexes native fields and signatures under the visible task without indexing examples", () => {
        const markdown = [
            "## List events at a venue [#events-list-venue]",
            "`GET /v3/venues/{venue_id}/events/` · `eventbrite.events.list(params)`",
            "- `start_date.range_start` (string, optional)",
            "```json",
            "- `ignore_this`",
            "```",
            "## Get an event [#events-get]",
            "`GET /v3/events/{event_id}/` · `eventbrite.events.get(params)`",
            "- `event_id` (string, required)",
            "- `start_date.range_start` (string, optional)",
        ].join("\n");

        expect(referenceSearchData(markdown, "api-reference")).toEqual({
            headings: [
                { id: "events-list-venue", content: "List events at a venue" },
                { id: "events-get", content: "Get an event" },
            ],
            contents: [
                {
                    heading: "events-list-venue",
                    content: "GET /v3/venues/{venue_id}/events/",
                },
                {
                    heading: "events-list-venue",
                    content: "start_date.range_start",
                },
                {
                    heading: "events-get",
                    content: "GET /v3/events/{event_id}/",
                },
                { heading: "events-get", content: "event_id" },
            ],
        });
        expect(referenceSearchData(markdown, "sdk-reference").contents).toEqual(
            [
                { heading: "events-list-venue", content: "events.list()" },
                {
                    heading: "events-list-venue",
                    content: "start_date.range_start",
                },
                { heading: "events-get", content: "events.get()" },
                { heading: "events-get", content: "event_id" },
            ],
        );
    });
});
