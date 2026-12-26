import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { getLLMText, source } from "@/lib/source";

const operation = z.object({ "x-sdk-methods": z.array(z.string()) });
const paths = z.record(z.string(), z.record(z.string(), operation));

/** Resolve the exact section a reader reaches from the public endpoint catalogue. */
const section = (pages: Map<string, string>, link: string): string => {
    const [url, id] = link.split("#");
    const text = pages.get(url ?? "");
    if (!text || !id) throw new Error(`Missing reference ${link}`);
    const block = text
        .split(/^## /m)
        .find((value) => value.split("\n", 1)[0]?.endsWith(`[#${id}]`));
    if (!block) throw new Error(`Missing section ${link}`);
    return block;
};

/** Parse the displayed JSON so a matching string in a field description cannot pass a test. */
const responses = async (
    group: string,
    section = "sdk-reference",
): Promise<unknown[]> => {
    const page = source.getPage([section, group]);
    if (!page) throw new Error(`Missing ${section}/${group}`);
    const text = await getLLMText(page);
    return Array.from(
        text.matchAll(
            /^```json title="(?:Example response|Recorded error)[^"]*" lineNumbers\r?\n([\s\S]+?)\r?\n```/gm,
        ),
        ([, body]) => JSON.parse(body ?? ""),
    );
};

describe("paired references", () => {
    it.each(["sdk-reference", "api-reference"])(
        "pins the introductions and sorts %s by visible title",
        (section) => {
            const root = `/docs/${section}`;
            const folder = source
                .getPageTree()
                .children.find(
                    (node) =>
                        node.type === "folder" &&
                        node.children.some(
                            (child) =>
                                child.type === "page" && child.url === root,
                        ),
                );
            if (folder?.type !== "folder") throw new Error(`Missing ${root}`);
            const pages = folder.children.flatMap((node) =>
                node.type === "page" ? [node] : [],
            );
            const names = pages.map((page) => String(page.name));
            expect(names.slice(0, 2)).toEqual(["Overview", "Authentication"]);
            expect(names.slice(2)).toEqual(
                names.slice(2).sort((a, b) => a.localeCompare(b, "en")),
            );
            const urls = pages.map((page) => page.url);
            const expected = source
                .getPages()
                .filter((page) => page.slugs[0] === section)
                .map((page) => page.url);
            expect(urls.sort()).toEqual(expected.sort());
        },
    );

    it("connects every OpenAPI variant to the matching SDK and HTTP examples in both directions", async () => {
        const pages = new Map<string, string>();
        for (const page of source.getPages()) {
            if (page.data.generated)
                pages.set(page.url, await getLLMText(page));
        }
        const catalogue = pages.get("/docs/endpoint-catalogue");
        if (!catalogue) throw new Error("Missing catalogue");

        // Compare method and path together so multiple scopes and the inventory writes stay distinct
        const expected: string[] = [];
        const json = await readFile("public/openapi.json", "utf8");
        for (const [path, operations] of Object.entries(
            paths.parse(JSON.parse(json).paths),
        )) {
            for (const [verb, operation] of Object.entries(operations)) {
                for (const method of operation["x-sdk-methods"])
                    expected.push(`${method} ${verb.toUpperCase()} /v3${path}`);
            }
        }

        const actual: string[] = [];
        const entries =
            /^\| \[([\w.]+)\(\)\]\(([^)]+)\) \| \[\x60([^\x60]+)\x60\]\(([^)]+)\)/gm;
        for (const [, method, sdk, request, api] of catalogue.matchAll(
            entries,
        )) {
            if (!sdk || !api || !request || !method)
                throw new Error("Incomplete catalogue row");
            const service = section(pages, sdk);
            const http = section(pages, api);
            expect(service).toContain(`(${api})`);
            expect(service).toContain(request);
            expect(service).toContain("```ts");
            expect(http).toContain(`(${sdk})`);
            expect(http).toContain(request);
            expect(http).toContain("curl --request");
            actual.push(`${method} ${request}`);
        }
        expect(actual.sort()).toEqual(expected.sort());
    });

    it("shows the native attendee envelope separately from the SDK projection", async () => {
        const sdk = source.getPage(["sdk-reference", "attendees"]);
        const api = source.getPage(["api-reference", "attendees"]);
        if (!sdk || !api) throw new Error("Missing attendee reference");

        const service = await getLLMText(sdk);
        const http = await getLLMText(api);
        expect(service).toContain("limit: 50");
        expect(service).toContain('"data": [');
        expect(service).toContain("Example response · 1 of 50 rows");
        expect(service).toContain('"count": 123,');
        expect(service).toContain('"hasMore": true');
        expect(service).toContain("attendees.stream()");
        expect(http).toContain('"attendees": [');
        expect(http).toContain("Example response · 1 of 50 rows");
        expect(http).toContain('"object_count": 123,');
        expect(http).not.toContain("page_size=");

        const [event] = await responses("attendees");
        const [native] = await responses("attendees", "api-reference");
        const rows = z
            .object({ attendees: z.array(z.unknown()) })
            .parse(native).attendees;
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({
            quantity: 1,
            release_time_utc: null,
            profile: { email: "morgan.lee@example.org" },
            barcodes: [{ barcode: "EXAMPLE-NOT-VALID", status: "unused" }],
            costs: { gross: { currency: "AUD", value: 0 } },
        });
        expect(event).toMatchObject({
            data: rows,
            error: null,
            count: 1,
            meta: { limit: 50, total: 1, hasMore: false },
        });
    });

    it("distinguishes an expanded order from its list entry", async () => {
        const orders = await responses("orders");
        const list = z
            .object({
                data: z.array(
                    z.object({ costs: z.record(z.string(), z.unknown()) }),
                ),
            })
            .parse(orders[0]);
        expect(list.data[0]?.costs).not.toHaveProperty("fee_components");
        expect(orders).toContainEqual(
            expect.objectContaining({
                data: expect.objectContaining({
                    costs: expect.objectContaining({
                        fee_components: [],
                        has_gts_tax: false,
                    }),
                    attendees: [
                        expect.objectContaining({
                            quantity: 1,
                            checked_in: false,
                        }),
                    ],
                }),
            }),
        );
    });

    it("retains provider page sizes, missing totals and empty collections", async () => {
        expect((await responses("inventory-tiers"))[0]).toMatchObject({
            count: 2,
            meta: { limit: 200 },
        });
        expect((await responses("default-questions"))[0]).toMatchObject({
            count: 22,
            meta: { limit: 10000 },
        });
        expect((await responses("formats"))[0]).toMatchObject({
            count: null,
            meta: { limit: null, locale: "en_US" },
        });
        expect((await responses("discounts"))[0]).toMatchObject({
            count: 1,
            data: [
                {
                    discount_type: "coded",
                    percent_off: "15.00",
                    status: "active",
                },
            ],
        });
        expect((await responses("webhooks"))[0]).toMatchObject({
            count: 0,
            data: [],
            error: null,
            meta: { hasMore: false, pageCount: 1 },
        });
        const hooks = source.getPage(["sdk-reference", "webhooks"]);
        if (!hooks) throw new Error("Missing webhooks page");
        expect(await getLLMText(hooks)).toContain(
            "The stream completes without yielding a record.",
        );
    });

    it("preserves the native bodies for writes and explicit no-content responses", async () => {
        const discounts = await responses("discounts", "api-reference");
        expect(discounts.at(-1)).toEqual({
            discount_id: "300000001235",
            deleted: true,
        });
        expect((await responses("discounts")).at(-1)).toEqual({
            data: discounts.at(-1),
            error: null,
            count: null,
            meta: null,
        });
        const groups = await responses("ticket-groups");
        expect(groups).toContainEqual({
            data: null,
            error: null,
            count: null,
            meta: null,
        });
        const http = source.getPage(["api-reference", "ticket-groups"]);
        if (!http) throw new Error("Missing ticket groups page");
        expect(await getLLMText(http)).toContain("HTTP/1.1 204 No Content");
        expect((await responses("pricing")).at(-1)).toMatchObject({
            data: {
                total_price: { currency: "AUD", value: 2778 },
                organizer_share: { value: 2500 },
            },
        });
        expect((await responses("text-overrides")).at(-1)).toMatchObject({
            data: {
                locale: "en_AU",
                strings: [{ message: "Event cancelled", message_code: null }],
            },
        });
    });

    it("replays media, event lifecycle and seat map responses from the test runs", async () => {
        const events = await responses("events", "api-reference");
        expect(events).toEqual(
            expect.arrayContaining([
                { published: true },
                { unpublished: true },
                { canceled: true },
                { deleted: true },
            ]),
        );
        const maps = await responses("seat-maps");
        expect(maps[0]).toMatchObject({
            data: [{ capacity: 112, event: { status: "live" } }],
        });
        expect(maps.at(-1)).toMatchObject({
            data: { capacity: 112, event: null, venue: null },
        });
        const media = await responses("media");
        expect(media).toContainEqual(
            expect.objectContaining({
                data: expect.objectContaining({
                    original: expect.objectContaining({
                        width: 2160,
                        height: 1080,
                    }),
                    image_sizes: expect.objectContaining({
                        small: expect.stringContaining("example.org"),
                    }),
                }),
            }),
        );
    });

    it("shows organisation aggregates and the recorded legacy failures in each reference", async () => {
        const sdk = await responses("reports");
        const api = await responses("reports", "api-reference");
        expect(api[0]).toMatchObject({
            topic_totals: [
                {
                    currency: "AUD",
                    gross: "0.0",
                    net: "0.0",
                    fees: "0.0",
                    quantity: 1,
                },
            ],
        });
        expect(api[0]).not.toHaveProperty("totals");
        expect(api[2]).toMatchObject({
            totals: { num_orders: 1, num_attendees: 1 },
            data: [{ topics: [{ num_orders: 1, num_attendees: 1 }] }],
        });
        for (const index of [0, 2]) {
            expect(sdk[index]).toEqual({
                data: api[index],
                error: null,
                count: null,
                meta: null,
            });
            expect(api[index + 1]).toMatchObject({
                error: "NOT_AUTHORIZED",
                status_code: 403,
            });
            expect(sdk[index + 1]).toMatchObject({
                data: null,
                error: { code: "NOT_AUTHORIZED", status: 403 },
                count: null,
                meta: null,
            });
        }
    });

    it("shows observed errors separately from illustrative successes", async () => {
        expect((await responses("balance"))[0]).toMatchObject({
            data: null,
            error: { code: "NOT_FOUND", status: 404 },
        });
        expect((await responses("teams", "api-reference"))[0]).toMatchObject({
            error: "NOT_FOUND",
            status_code: 404,
        });
    });
});
