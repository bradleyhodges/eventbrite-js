import assert from "node:assert/strict";
import { join } from "node:path";
import { type Contract, readContracts } from "./contracts";
import {
    anchor,
    apiLink,
    groups,
    httpAnchor,
    providerLink,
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
    withWalkthrough,
} from "./entries";
import { controls, fields } from "./fields";
import { generateOpenApi } from "./openapi";
import { block, content, Page, save, site } from "./page";
import type { Schema } from "./schemas";

const setup = block(
    "ts",
    "Create the client",
    `import { createClient } from "@bradleyhodges/eventbrite-js";

const eventbrite = createClient();`,
);
const json = (value: unknown): string => `${JSON.stringify(value, null, 4)}\n`;

/** Build both views of a service from the same set of scoped calls. */
const servicePages = async (
    name: string,
    contracts: Contract[],
    models: Record<string, Schema>,
): Promise<string[]> => {
    const service = services[name];
    assert(service && contracts.length, `Missing reference for ${name}`);
    const [title, description] = service;
    const sdk = new Page(`sdk-reference/${slug(name)}`, title, description);
    const api = new Page(`api-reference/${slug(name)}`, title, description);
    const aliases =
        name === "events"
            ? " `eventbrite.event` and `eventbrite.events` refer to the same service."
            : "";
    sdk.add(
        `Use a [server-side token](/docs/authentication). The examples share this client and show synthetic responses.${aliases}`,
    );
    sdk.add(setup);
    api.add(
        "Use an [access token](/docs/authentication) with the required permissions. The cURL examples use fictional IDs and show synthetic response excerpts. Check [errors and retries](/docs/errors) before handling failures.",
    );

    const methods = new Set<string>();
    const operations = new Map<string, Contract[]>();
    const scopes = new Map<string, Contract[]>();

    // A shared verb and path can span non-adjacent SDK declarations
    for (const contract of contracts) {
        const operation = httpAnchor(contract);
        operations.set(operation, [
            ...(operations.get(operation) ?? []),
            contract,
        ]);
        scopes.set(contract.id, [...(scopes.get(contract.id) ?? []), contract]);
    }

    // Keep every request variant beside its own HTTP heading and reverse link
    const seenModels = new Set<string>();
    for (const variants of operations.values()) {
        for (const [index, contract] of variants.entries())
            httpEntry(api, contract, models, index === 0, seenModels);
    }

    let list:
        | { contract: Contract; result: Awaited<ReturnType<typeof sdkEntry>> }
        | undefined;
    for (const [id, variants] of scopes) {
        methods.add(id);
        sdk.heading(`${id}()`, anchor(id));
        for (const contract of variants) {
            const result = await sdkEntry(sdk, contract, models);
            if (!list && id === `${name}.list`) list = { contract, result };
            const extra = companion(sdk, contract, result, models);
            if (extra) methods.add(extra);
        }
    }

    // Traversal has no additional provider route, so use the first supported list scope
    if (list) {
        for (const method of helpers(sdk, list.contract, list.result))
            methods.add(method);
    }
    sdk.heading("Request options", "request-options");
    sdk.table("Shared controls", controls);
    sdk.add(
        "Pass these alongside the method inputs. See [errors and retries](/docs/errors) for cancellation and [result helpers](/docs/sdk-reference/utilities) for narrowing.",
    );
    await Promise.all([sdk.write(), api.write()]);
    return [...methods];
};

/** A model appears once. Recursive relationships link back to that definition. */
const typesPage = async (
    models: Record<string, Schema>,
    declarations: Record<string, string>,
    calls: Contract[],
): Promise<void> => {
    const page = new Page(
        "sdk-reference/types",
        "Types",
        "Look up request inputs, response records and the SDK's public exports.",
    );
    page.add(
        "Import types from `@bradleyhodges/eventbrite-js`. An optional field may be absent. A nullable field can be present with the value `null`. Use [expansions](/docs/expansions) to request related records and [result helpers](/docs/sdk-reference/utilities) to narrow a response.",
    );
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
    for (const name of Object.keys(models).sort()) {
        const schema = models[name];
        assert(schema);
        page.heading(name, anchor(name));
        const related = new Set(
            calls
                .filter((contract) =>
                    JSON.stringify([
                        contract.response,
                        contract.request,
                    ]).includes(`/schemas/${name}"`),
                )
                .map((contract) => contract.id),
        );
        if (related.size)
            page.add(
                [...related]
                    .map((id) => `[${id}()](${sdkLink(id)})`)
                    .join(" · "),
            );
        page.table("Fields", fields(models, schema, 0));
    }
    await page.write();
};

/** Generate page-local data ahead of indexing, keeping the SDK and compiler out of Next.js. */
const generate = async (): Promise<void> => {
    const snapshot = await readContracts();
    const { schemas, sdkSchemas, publicMethods } = snapshot;
    const contracts = snapshot.contracts.map(withWalkthrough);
    const models = { ...schemas, ...sdkSchemas };
    const catalogue = new Page(
        "endpoint-catalogue",
        "Endpoint catalogue",
        "Find the TypeScript method for an Eventbrite v3 request or open its native HTTP example.",
    );
    catalogue.add(
        "[Download OpenAPI](/openapi.json) · [Eventbrite v3 reference](https://www.eventbrite.com/platform/new/api) · [API Blueprint](https://www.eventbrite.com/platform/new/docs/eventbrite-api-v3-public.apib)",
    );
    const sidebar: string[] = [];
    const methods: string[] = [];
    const operations = new Map<string, string>();
    const variants = new Set<string>();

    // Generate the catalogue and navigation in the same order as the paired references
    for (const [chapter, names] of Object.entries(groups)) {
        sidebar.push(`---${chapter}---`, ...names.map(slug));
        catalogue.heading(chapter, slug(chapter));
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
                assert.equal(operations.get(operation) ?? location, location);
                operations.set(operation, location);
                assert(
                    !variants.has(contract.operationId),
                    contract.operationId,
                );
                variants.add(contract.operationId);
                rows.push(
                    `| [${contract.id}()](${sdkLink(contract.id)}) | [\`${contract.method.toUpperCase()} /v3${contract.path}\`](${location}) | [${titles[contract.operationId]}](${providerLink(contract)}) |`,
                );
            }
        }
        catalogue.add(rows.join("\n"));
    }
    // Fail generation on missing helpers, duplicate routes or collapsed scope variants
    assert.deepEqual(
        methods.sort(),
        [...publicMethods].sort(),
        "SDK coverage changed",
    );
    assert.equal(variants.size, contracts.length);
    assert.equal(new Set(operations.values()).size, operations.size);
    await Promise.all([
        catalogue.write(),
        typesPage(models, snapshot.exports, contracts),
        save(
            join(content, "sdk-reference", "meta.json"),
            json({
                title: "SDK Reference",
                pages: [
                    "index",
                    "auth",
                    ...sidebar,
                    "---Client---",
                    "http",
                    "types",
                    "utilities",
                ],
            }),
        ),
        save(
            join(content, "api-reference", "meta.json"),
            json({ title: "API Reference", pages: ["index", ...sidebar] }),
        ),
        save(
            join(site, "public", "openapi.json"),
            json(await generateOpenApi(snapshot)),
        ),
    ]);
    console.log(
        `Generated ${Object.keys(services).length} services, ${methods.length} methods, ${variants.size} request variants and ${operations.size} HTTP operations.`,
    );
};

await generate();
