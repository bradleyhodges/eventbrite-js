import { describe, expect, it } from "vitest";
import { normalizeQuery, prioritizeMatch } from "@/lib/search";
import { search } from "./index";
import { GET } from "./route";

describe("docs search route", () => {
    it("exports the same advanced index used for reference lookups", async () => {
        const response = await GET();

        expect(response.ok).toBe(true);

        const exportedIndex: unknown = await response.json();

        expect(Array.isArray(exportedIndex)).toBe(false);
        expect(exportedIndex).toMatchObject({ type: "advanced" });
        expect(exportedIndex).toEqual(
            JSON.parse(JSON.stringify(await search.export())),
        );
    });

    it.each([
        ["events.get", "/docs/sdk-reference/events#eventsget"],
        ["event.get", "/docs/sdk-reference/events#eventsget"],
        ["events.list", "/docs/sdk-reference/events#eventslist"],
        [
            "eventbrite.attendees.list",
            "/docs/sdk-reference/attendees#attendeeslist",
        ],
        [
            "/v3/events/{event_id}/attendees/",
            "/docs/api-reference/attendees#attendees-list-event",
        ],
        [
            "/v3/events/:event_id/attendees/",
            "/docs/api-reference/attendees#attendees-list-event",
        ],
        [
            "/v3/organizations/:organization_id/events/:event_id/ticket_classes/:ticket_class_id/ticket_groups/",
            "/docs/api-reference/ticket-groups#ticket-groups-set-for-ticket-class",
        ],
    ])(
        "prioritizes the section for %s above partial matches",
        async (input, url) => {
            const query = normalizeQuery(input);
            const results = await search.search(query);
            const ranked = prioritizeMatch({
                query,
                items: results.map((item) => ({
                    ...item,
                    hastContent: { type: "root", children: [] },
                })),
            });
            expect(ranked?.[0]).toMatchObject({ type: "page", url });
        },
    );

    it.each([
        ["attendees.list", "/docs/sdk-reference/attendees#"],
        ["changed_since", "/docs/sdk-reference/attendees#attendeeslist"],
        ["changed_since", "/docs/api-reference/attendees#attendees-list-event"],
        ["start_date.range_start", "/docs/sdk-reference/events#"],
        ["/events/:event_id/attendees/", "/docs/api-reference/attendees#"],
        [
            "GET /v3/events/:event_id/attendees/",
            "/docs/api-reference/attendees#",
        ],
        ["AttendeeProfile", "/docs/sdk-reference/types#attendeeprofile"],
        ["EventbriteError", "/docs/sdk-reference/types#"],
    ])("finds %s in the generated reference", async (query, path) => {
        const results = await search.search(query, { limit: 30 });
        expect(results.some(({ url }) => url.startsWith(path))).toBe(true);
    });
});
