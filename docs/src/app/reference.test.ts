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

describe("paired references", () => {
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
    });
});
