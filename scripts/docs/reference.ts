import assert from "node:assert/strict";
import { readdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { readContracts } from "./contracts";
import {
    apiLink,
    groups,
    httpAnchor,
    providerLink,
    type ReferenceContract,
    referenceContracts,
    sdkLink,
    services,
    slug,
    titles,
} from "./directory";
import {
    companion,
    helpers,
    httpEntry,
    sdkEntry,
    withResponseExample,
} from "./entries";
import { fields } from "./fields";
import { modelDescriptions } from "./models";
import { generateOpenApi } from "./openapi";
import { content, Page, save, site } from "./page";
import { excerptSizes, recorded, recordedErrors } from "./samples";
import type { Schema } from "./schemas";

const json = (value: unknown): string => `${JSON.stringify(value, null, 4)}\n`;

/** Build both views of a service from the same set of scoped calls. */
const servicePages = async (
    name: string,
    contracts: ReferenceContract[],
    models: Record<string, Schema>,
): Promise<string[]> => {
    const service = services[name];
    assert(service && contracts.length, `Missing reference for ${name}`);
    const [title, description] = service;
    const sdk = new Page(`sdk-reference/${slug(name)}`, title, description);
    const api = new Page(`api-reference/${slug(name)}`, title, description);
    api.add('import { ApiTocTitle } from "@/components/reference-header";', "");
    api.add(
        `The [${title} service](/docs/sdk-reference/${slug(name)}) exposes these Eventbrite API endpoints.`,
    );

    const methods = new Set<string>();
    const operations = new Map<string, ReferenceContract[]>();
    const scopes = new Map<string, ReferenceContract[]>();

    // A shared verb and path can span non-adjacent SDK declarations
    const listId = `${name}.list`;
    const ordered = [...contracts].sort(
        (a, b) => Number(b.id === listId) - Number(a.id === listId),
    );
    for (const contract of ordered) {
        const operation = httpAnchor(contract);
        operations.set(operation, [
            ...(operations.get(operation) ?? []),
            contract,
        ]);
        scopes.set(contract.id, [...(scopes.get(contract.id) ?? []), contract]);
    }

    // Keep every request variant beside its own HTTP heading and reverse link
    for (const variants of operations.values()) {
        for (const contract of variants) await httpEntry(api, contract, models);
    }

    for (const [id, variants] of scopes) {
        methods.add(id);
        const [first] = variants;
        assert(first);
        const result = await sdkEntry(sdk, first, models);
        for (const variant of variants.slice(1))
            await sdkEntry(sdk, variant, models);

        // A single list method shares its traversal helpers across all scopes
        if (id === listId) {
            for (const method of await helpers(sdk, first, models))
                methods.add(method);
        }
        const extra = companion(sdk, first, result, models);
        if (extra) methods.add(extra);
    }
    await Promise.all([sdk.write(), api.write()]);
    return [...methods];
};

/** A model appears once. Recursive relationships link back to that definition. */
const typesPage = async (
    models: Record<string, Schema>,
    declarations: Record<string, string>,
    inputs: Set<string>,
): Promise<void> => {
    const page = new Page(
        "sdk-reference/types",
        "Type shapes",
        "Look up request inputs, response records and the SDK's public exports.",
    );
    page.heading("Result envelopes", "result-envelopes");
    page.shape("EventbriteResult", "Return value for a single SDK operation.", [
        {
            name: "data",
            type: "T | null",
            description: "Response data on success.",
        },
        {
            name: "error",
            type: "EventbriteError | null",
            description: "Typed error on failure.",
        },
        {
            name: "count",
            type: "null",
            description: "Reserved for list results.",
        },
        {
            name: "meta",
            type: "null",
            description: "Reserved for list results.",
        },
    ]);
    page.shape(
        "EventbritePageMeta",
        "Pagination metadata returned by list methods.",
        [
            {
                name: "page",
                type: "number | null",
                description: "Current page number.",
            },
            { name: "limit", type: "number | null", description: "Page size." },
            {
                name: "total",
                type: "number | null",
                description: "Total matching records.",
            },
            {
                name: "pageCount",
                type: "number | null",
                description: "Total pages.",
            },
            {
                name: "hasMore",
                type: "boolean | null",
                description: "Whether more records are available.",
            },
            {
                name: "continuation",
                type: "string | null",
                description: "Token for the next request.",
            },
            {
                name: "locale",
                type: "string",
                required: false,
                description: "Locale returned by Eventbrite.",
            },
        ],
    );
    page.shape("EventbriteError", "A request, validation, or API error.", [
        {
            name: "code",
            type: "string",
            description: "Error code for programmatic handling.",
        },
        { name: "message", type: "string", description: "Error message." },
        {
            name: "description",
            type: "string",
            required: false,
            description: "Description from Eventbrite.",
        },
        {
            name: "status",
            type: "number",
            required: false,
            description: "HTTP status code.",
        },
        {
            name: "argumentErrors",
            type: "ArgumentErrors",
            required: false,
            description: "Validation errors by field.",
        },
        {
            name: "retryAfterMs",
            type: "number",
            required: false,
            description: "Delay before retrying in milliseconds.",
        },
        {
            name: "requestId",
            type: "string",
            required: false,
            description: "Request identifier returned by Eventbrite.",
        },
        {
            name: "attempts",
            type: "number",
            required: false,
            description: "Number of HTTP attempts made.",
        },
    ]);

    for (const input of [false, true]) {
        const heading = input ? "Request inputs" : "Response models";
        page.heading(heading, slug(heading));
        for (const name of Object.keys(models).sort()) {
            if (inputs.has(name) !== input) continue;
            const schema = models[name];
            assert(schema);
            const description =
                schema.description?.replaceAll("`", "") ??
                modelDescriptions[name];
            assert(description, `Missing type description for ${name}`);
            page.shape(name, description, fields(models, schema, 0));
        }
    }

    page.heading("Public exports", "public-exports");
    page.add(
        "Select a source file to see the definitions of its exports. For authentication, transport and return types, see [OAuth](/docs/sdk-reference/auth), [custom requests](/docs/sdk-reference/http) and [result helpers](/docs/sdk-reference/utilities).",
    );
    // Link non-wire symbols to their source modules instead of inventing JSON schemas
    const byFile = new Map<string, string[]>();
    for (const name of Object.keys(declarations).sort()) {
        const source = declarations[name];
        if (!source || models[name]) continue;
        const names = byFile.get(source) ?? [];
        names.push(name);
        byFile.set(source, names);
    }
    const rows = ["| Declaration | Exports |", "| --- | --- |"];
    for (const [file, names] of [...byFile].sort(([a], [b]) =>
        a.localeCompare(b, "en"),
    )) {
        rows.push(
            `| [${file.slice(4)}](https://github.com/bradleyhodges/eventbrite/blob/main/${file}) | ${names.map((name) => `\`${name}\``).join(", ")} |`,
        );
    }
    page.add(rows.join("\n"));
    await page.write();
};

/** Keep both introductions first, then sort by the title the reader sees. */
const referencePages = (extra: Record<string, string> = {}): string[] => {
    const titles = Object.entries(services).map(
        ([name, [title]]): [string, string] => [slug(name), title],
    );
    titles.push(...Object.entries(extra));
    titles.sort(([, left], [, right]) => left.localeCompare(right, "en"));
    return ["index", "auth", ...titles.map(([name]) => name)];
};

/** Remove obsolete generated pages before Fumadocs indexes the directory, including unlisted pages. */
const writeReferenceIndex = async (
    section: "sdk-reference" | "api-reference",
    title: string,
    pages: string[],
): Promise<void> => {
    const directory = join(content, section);
    const generated = join(site, ".generated");

    // Only prune pages marked by the generator. Handwritten guides can be absent from the sidebar.
    for (const entry of await readdir(directory, { withFileTypes: true })) {
        if (!entry.isFile() || !entry.name.endsWith(".mdx")) continue;
        const name = entry.name.slice(0, -4);
        if (pages.includes(name)) continue;
        const file = join(directory, entry.name);
        const header = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(
            await readFile(file, "utf8"),
        )?.[1];
        if (!header || !/^generated: true\r?$/m.test(header)) continue;

        await rm(file, { force: true });
        await rm(join(generated, "fields", section, `${name}.json`), {
            force: true,
        });
        await rm(join(generated, "markdown", section, `${name}.md`), {
            force: true,
        });
    }
    await save(join(directory, "meta.json"), json({ title, pages }));
};

/** Generate page-local data ahead of indexing, keeping the SDK and compiler out of Next.js. */
const generate = async (): Promise<void> => {
    const snapshot = await readContracts();
    const { schemas, sdkSchemas, publicMethods } = snapshot;
    const contracts = referenceContracts(
        snapshot.contracts.map(withResponseExample),
    );
    const models = { ...schemas, ...sdkSchemas };
    const catalogue = new Page(
        "endpoint-catalogue",
        "Endpoint Catalogue",
        "Find the TypeScript method for an Eventbrite v3 request or open its native HTTP example.",
    );
    catalogue.add(
        'import { PathParameter } from "@/components/reference-header/path";',
        "",
    );
    catalogue.add(
        "[Download OpenAPI](/openapi.json) · [Eventbrite v3 reference](https://www.eventbrite.com/platform/new/api) · [API Blueprint](https://www.eventbrite.com/platform/new/docs/eventbrite-api-v3-public.apib)",
    );
    const methods: string[] = [];
    const operations = new Map<string, string>();
    const variants = new Set<string>();

    // Keep the catalogue grouped by task independently of sidebar order
    for (const [chapter, names] of Object.entries(groups)) {
        catalogue.heading(chapter, slug(chapter));
        const links: string[] = [];
        const rows = [
            "| SDK method | HTTP operation | Source |",
            "| --- | --- | --- |",
        ];
        for (const name of names) {
            const calls = contracts.filter(
                (contract) => contract.group === name,
            );
            methods.push(...(await servicePages(name, calls, models)));
            for (const contract of calls) {
                const location = apiLink(contract);
                const operation = `${contract.method} ${contract.path}`;
                const group = httpAnchor(contract);
                assert.equal(operations.get(operation) ?? group, group);
                operations.set(operation, group);
                const method = sdkLink(contract.id, contract.sdkAnchor);
                assert(
                    !variants.has(contract.operationId),
                    contract.operationId,
                );
                variants.add(contract.operationId);
                // Highlight the catalogue's OpenAPI placeholders without changing the linked request
                const request = `${contract.method.toUpperCase()} /v3${contract.path}`;
                const highlighted = request.replaceAll(
                    /\{\w+\}/g,
                    '<PathParameter value="$&" />',
                );
                links.push(
                    `- [<code>${highlighted}</code>](${location}) — [${contract.id}()](${method})`,
                );
                rows.push(
                    `| [${contract.id}()](${method}) | [\`${request}\`](${location}) | [${titles[contract.operationId]}](${providerLink(contract)}) |`,
                );
            }
        }
        catalogue.add(links.join("\n"), rows.join("\n"));
    }
    // Fail generation on missing helpers, duplicate routes or collapsed scope variants
    assert.deepEqual(
        methods.sort(),
        [...publicMethods].sort(),
        "SDK coverage changed",
    );
    assert.equal(variants.size, contracts.length);
    // A renamed route must not silently fall back to an illustrative response
    for (const id of [...Object.keys(recorded), ...Object.keys(recordedErrors)])
        assert(
            variants.has(id),
            `No request example for recorded operation ${id}`,
        );
    for (const id of Object.keys(excerptSizes))
        assert(Object.hasOwn(recorded, id), `Missing captured page for ${id}`);
    assert.equal(new Set(operations.values()).size, operations.size);
    await Promise.all([
        catalogue.write(),
        typesPage(models, snapshot.exports, new Set(Object.keys(sdkSchemas))),
        writeReferenceIndex(
            "sdk-reference",
            "SDK Reference",
            referencePages({
                http: "Raw HTTP",
                types: "Type shapes",
                utilities: "Utilities",
            }),
        ),
        writeReferenceIndex("api-reference", "API Reference", referencePages()),
        save(
            join(site, "public", "openapi.json"),
            json(await generateOpenApi(snapshot)),
        ),
    ]);
    console.log(
        `Generated ${Object.keys(services).length} services, ${methods.length} methods, ${variants.size} request variants and ${operations.size} HTTP operations. Recorded responses include ${Object.keys(recorded).length} successes. Recorded errors total ${Object.keys(recordedErrors).length}.`,
    );
};

await generate();
