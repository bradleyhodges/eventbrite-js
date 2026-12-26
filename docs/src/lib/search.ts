import type {
    SearchResult,
    SearchResultItem,
    StaticOptions,
} from "fumadocs-core/search/client";
import type { AdvancedIndex } from "fumadocs-core/search/server";

export const docsSearchOptions = {
    from: "/api/search",
    // Include candidate groups for common tokens such as "get" and "list"
    search: { limit: 256 },
} satisfies StaticOptions;

const visibleLimit = 30;

/** Match pasted client calls and the event alias to the canonical SDK headings. */
export const normalizeQuery = (input: string): string =>
    input
        .trim()
        .replace(/^eventbrite\./i, "")
        .replace(/^event\./i, "events.")
        .replace(/\(\)$/, "");

/**
 * Prefer an exact method, parameter or endpoint over partial matches. Keep the
 * original group labels as context and let Enter open the section directly.
 *
 * @param result - Fumadocs' grouped results for the last completed query.
 */
export const prioritizeMatch = (
    result?: SearchResult,
): SearchResultItem[] | undefined => {
    if (!result) return;
    const { query, items } = result;
    const key = query.toLowerCase();
    const isPath = key.startsWith("/");
    let group: string[] = [];

    for (const item of items) {
        if (item.type === "table") continue;
        if (item.type === "page") {
            group = [...(item.breadcrumbs ?? []), item.content];
            continue;
        }

        const content = item.content.toLowerCase().replace(/\(\)$/, "");
        const matches = isPath
            ? content.replace(/^(get|post|delete|put|patch) (\/v3)?/, "") ===
              key.replace(/^\/v3/, "")
            : content === key;
        if (!matches) continue;

        return [
            { ...item, type: "page", breadcrumbs: group },
            ...items
                .filter((entry) => entry !== item)
                .slice(0, visibleLimit - 1),
        ];
    }
    return items.slice(0, visibleLimit);
};

/**
 * Index the references' stable section anchors and native field names. The
 * generated Markdown includes the information behind the MDX components.
 * Indexing JSON and code samples would duplicate records and obscure matches.
 *
 * @param markdown - A generated companion file with explicit level-two anchors.
 *
 * @returns Compact records grouped by their actual on-page anchor.
 */
export const referenceSearchData = (
    markdown: string,
): AdvancedIndex["structuredData"] => {
    const data: AdvancedIndex["structuredData"] = {
        headings: [],
        contents: [],
    };
    const indexed = new Set<string>();
    let heading: string | undefined;
    let inCode = false;

    for (const line of markdown.split(/\r?\n/)) {
        if (line.startsWith("```")) {
            inCode = !inCode;
            continue;
        }
        if (inCode) continue;

        // Keep the generated anchor, including disambiguation for scoped methods
        const section = /^## (.+?) \[#([\w-]+)\]$/.exec(line);
        if (section) {
            heading = section[2];
            const content = section[1].replaceAll("`", "");
            data.headings.push({
                id: heading,
                content,
            });
            indexed.add(content);
            continue;
        }
        if (!heading) continue;

        // Each public export is a lookup target, even without a separate model section
        if (heading === "public-exports") {
            for (const match of line.matchAll(/`(\w+)`/g))
                data.contents.push({ heading, content: match[1] });
            continue;
        }

        // Keep dotted query parameters intact and link repeats to their first use
        // A paired SDK signature is indexed as a method. HTTP pages own path lookups.
        const endpoint = /^`((?:GET|POST|DELETE|PUT|PATCH) \/[^`]+)`$/.exec(
            line,
        );
        const field = /^\s*- `([^`]+)`/.exec(line);
        const content = endpoint?.[1] ?? field?.[1];
        if (!content || indexed.has(content)) continue;
        indexed.add(content);
        data.contents.push({ heading, content });
    }

    return data;
};
