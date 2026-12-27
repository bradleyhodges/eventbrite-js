import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { repositoryUrl, siteUrl } from "@/lib/shared";
import {
    getLLMText,
    getPageMarkdownUrl,
    getSourceUrl,
    markdown,
    source,
} from "@/lib/source";
import { proxy } from "@/proxy";
import sitemap from "./sitemap";

describe("Markdown negotiation", () => {
    it.each([
        ["/docs.md", "text/html", "/llms.mdx/docs/content.md"],
        ["/docs", "text/markdown", "/llms.mdx/docs/content.md"],
        [
            "/docs/sdk-reference/attendees",
            "text/html;q=0.5, text/markdown",
            "/llms.mdx/docs/sdk-reference/attendees/content.md",
        ],
        [
            "/docs/sdk-reference/attendees.md",
            "*/*",
            "/llms.mdx/docs/sdk-reference/attendees/content.md",
        ],
    ])("rewrites %s to the matching Markdown file", (path, accept, file) => {
        const request = new NextRequest(
            `https://example.test${path}?view=all`,
            {
                headers: { accept },
            },
        );

        const { headers } = proxy(request);
        expect(headers.get("x-middleware-rewrite")).toBe(
            `https://example.test${file}?view=all`,
        );
        expect(headers.get("vary")).toContain("Accept");
    });

    it.each(["*/*", "text/html, text/markdown;q=0.1", "text/markdown;q=0"])(
        "preserves HTML for Accept %s",
        (accept) => {
            const request = new NextRequest("https://example.test/docs", {
                headers: { accept },
            });

            expect(proxy(request).headers.has("x-middleware-rewrite")).toBe(
                false,
            );
        },
    );
});

describe("documentation sources", () => {
    it("keeps hand-written examples and links to the MDX file", async () => {
        const page = source.getPage(["getting-started"]);
        if (!page) throw new Error("Getting started is missing.");

        expect(getSourceUrl(page)).toBe(
            `${repositoryUrl}/blob/main/docs/content/docs/getting-started.mdx`,
        );
        const text = await getLLMText(page);
        expect(text).toContain("pnpm add @bradleyhodges/eventbrite-js");
        expect(text).toContain("eventbrite.users.me()");
        expect(text).not.toContain("<MultiPackageManager");
        expect(text).toContain("Keep private tokens out of browser bundles");
        expect(text).not.toContain("<CautionNote");
    });

    it("links generated references to the script and includes their fields", async () => {
        const page = source.getPage(["sdk-reference", "attendees"]);
        if (!page) throw new Error("Attendees is missing.");

        expect(getSourceUrl(page)).toBe(
            `${repositoryUrl}/blob/main/scripts/docs/reference.ts`,
        );
        expect(getPageMarkdownUrl(page)).toBe(
            "/llms.mdx/docs/sdk-reference/attendees/content.md",
        );
        const text = await getLLMText(page);
        expect(text).toContain("attendees.list");
        expect(text).toContain("changed_since");
        expect(text).not.toContain("<ReferenceGrid");
    });

    it("exports helper signatures, fields and examples without UI components", async () => {
        const page = source.getPage(["sdk-reference", "http"]);
        if (!page) throw new Error("HTTP helpers are missing.");
        const text = await getLLMText(page);

        expect(text).toContain(
            "## Send an authenticated request [#clientrequest]",
        );
        expect(text.match(/Send an authenticated request/g)).toHaveLength(1);
        expect(text).not.toContain("[toc]");
        expect(text).toContain("`client.request(method, path, options)`");
        expect(text).toContain("- `method` (HttpMethod, required)");
        expect(text).toContain("const profile = await client.request");
        expect(text).not.toMatch(
            /<(CodeRail|ReferenceGrid|FieldTable|ReferenceHeader)/,
        );
    });

    it("lists every page once in the sitemap and links its Markdown in the index", () => {
        const pages = source.getPages();
        const urls = sitemap().map(({ url }) => url);
        const index = markdown.index();

        expect(new Set(urls).size).toBe(pages.length + 1);
        expect(urls).toContain(siteUrl.href);
        for (const page of pages) {
            const url = new URL(page.url, siteUrl).href;
            expect(urls).toContain(url);
            expect(index).toContain(`(${url}.md)`);
        }
    });
});
