import assert from "node:assert/strict";
import type { Field } from "../../docs/src/lib/reference-types";
import { createClient } from "../../src";
import type { Contract } from "./contracts";
import {
    anchor,
    apiLink,
    describe,
    httpAnchor,
    providerLink,
    sdkLink,
    titles,
} from "./directory";
import { fields, inputs, label, returns } from "./fields";
import { block, type Page } from "./page";
import type { Schema } from "./schemas";

type Models = Record<string, Schema>;
type Result = Awaited<ReturnType<Contract["route"]["invoke"]>>;
const json = (value: unknown): string => JSON.stringify(value, null, 4);
const format = (options?: object): string =>
    options ? json(options).replace(/^(\s*)"([a-z_]\w*)":/gim, "$1$2:") : "";
const status = (contract: Contract): number =>
    contract.id === "ticketGroups.setForTicketClass" ? 204 : 200;
const success = "if (error) throw error;";

/**
 * Exercise a full first page for the attendee walkthrough without changing the route suite's fixture.
 *
 * @param contract - Checked method and native request, including the one-row example.
 *
 * @returns The original contract or a copy with 50 of 123 fictional registrations.
 */
export const withWalkthrough = (contract: Contract): Contract => {
    if (contract.operationId !== "attendees.list.event") return contract;
    const { route } = contract;
    const seed = route.response;
    assert(seed && "attendees" in seed && Array.isArray(seed.attendees));
    const [first] = seed.attendees;
    assert(first && typeof first === "object");

    // Keep the first registration consistent with the single-attendee and order lookups
    const attendees = Array.from({ length: 50 }, (_, index) =>
        index === 0
            ? first
            : {
                  ...first,
                  id: String(1000 + index),
                  order_id: String(2000 + index),
              },
    );
    const pagination = {
        page_number: 1,
        page_size: attendees.length,
        page_count: 3,
        object_count: 123,
        has_more_items: true,
    };
    return {
        ...contract,
        route: { ...route, response: { ...seed, attendees, pagination } },
    };
};

/** Abbreviate long lists for display only after the client has processed all rows. */
const responseBlock = (
    result: unknown,
    title = "Example response",
    key = "data",
): string => {
    if (result && typeof result === "object") {
        const rows: unknown = Reflect.get(result, key);
        if (Array.isArray(rows) && rows.length > 5) {
            const excerpt = { ...result, [key]: rows.slice(0, 1) };
            return block(
                "json",
                `${title} · 1 of ${rows.length} rows`,
                json(excerpt),
            );
        }
    }
    return block("json", title, json(result));
};

/** Run the exact example against a local response. No credentials or outbound requests are involved. */
const example = async (contract: Contract): Promise<Result> => {
    const { route } = contract;
    const client = createClient({
        token: "example",
        fetch: async () =>
            route.response === null
                ? new Response(null, { status: status(contract) })
                : Response.json(route.response),
    });

    // Keep the service projection tied to this exact scope's native response
    const result = await route.invoke(client);
    assert.equal(result.error, null, contract.operationId);
    const native = route.response;
    if (route.collection)
        assert(
            native && Object.hasOwn(native, route.collection),
            contract.operationId,
        );
    assert.deepEqual(
        result.data,
        route.collection && native
            ? Reflect.get(native, route.collection)
            : native,
        contract.operationId,
    );
    return result;
};

/** A list has several SDK entry points but only the selected scope has a wire route. */
export const sdkEntry = async (
    page: Page,
    contract: Contract,
    models: Models,
): Promise<Result> => {
    const title = titles[contract.operationId];
    assert(title, `Missing task name for ${contract.operationId}`);
    const result = await example(contract);
    const id = contract.id === "events.get" ? "event.get" : contract.id;
    const names = contract.route.collection
        ? "data, error, count, meta"
        : "data, error";
    const args = format(contract.options).replaceAll("\n", "\n    ");
    const code = `const { ${names} } =\n    await eventbrite.${id}(${args});\n\n${success}`;
    const related = [`[HTTP request](${apiLink(contract)})`];
    if (contract.sdkParameters.some((p) => p.name === "expand"))
        related.push("[Expansions](/docs/expansions)");
    if (contract.route.collection)
        related.push("[Pagination](/docs/pagination)");
    if (contract.id === "teams.list")
        related.push("[Team search](#teamssearch)");
    if (contract.id === "ticketClasses.list")
        related.push("[Tickets for sale](#ticketclassesforsale)");
    page.grid({
        title,
        method: contract.method.toUpperCase(),
        path: `/v3${contract.path}`,
        sdk: `eventbrite.${contract.id}(${contract.sdkParameters.length ? "options" : ""})`,
        description: describe(contract),
        tables: [
            ["Input", inputs(models, contract.sdkParameters, contract)],
            ["Returns", returns(models, contract)],
        ],
        links: related.join(" · "),
        code: [block("ts", title, code), responseBlock(result)],
    });
    return result;
};

const traversal = {
    iterate: [
        "Collect a batch",
        "Collect all selected pages in memory. A later failure discards the partial array and returns an error.",
    ],
    pages: [
        "Read page by page",
        "Save a checkpoint after processing each page. A later failure throws without rolling back delivered pages.",
    ],
    stream: [
        "Stream records",
        "Read one row at a time. Breaking the loop stops pagination. A later failure throws after any rows already delivered.",
    ],
} as const;

/** Use one page as a bounded, reproducible example for all three traversal modes. */
export const helpers = (
    page: Page,
    contract: Contract,
    result: Result,
): string[] => {
    const { group, route, options } = contract;
    const type = label(
        contract.response?.properties?.[route.collection ?? ""]?.items ?? {},
    );
    assert(Array.isArray(result.data) && result.data.length > 0);
    const methods: string[] = [];
    for (const [mode, [title, description]] of Object.entries(traversal)) {
        const id = `${group}.${mode}`;
        const call = `eventbrite.${id}(${format({ ...options, maxPages: 1 })})`;
        const collect = mode === "iterate";
        const row = mode === "stream";
        const value = row ? "record" : "page";
        const code = collect
            ? `const { data, error, count, meta } = await ${call};\n\n${success}`
            : `for await (const ${value} of ${call}) {\n    ${row ? "console.log(Object.keys(record));" : "console.log(page.data.length);"}\n    break;\n}`;
        const output = collect
            ? { ...result, meta: { ...Object(result.meta), pagesFetched: 1 } }
            : row
              ? result.data[0]
              : result;
        const outputType = collect
            ? `EventbriteCollectionResult<${type}>`
            : row
              ? type
              : `EventbritePage<${type}>`;
        page.heading(`${id}()`, anchor(id));
        page.grid({
            title,
            sdk: `eventbrite.${id}(options)`,
            description,
            tables: [
                [
                    "Input",
                    [
                        {
                            name: "options",
                            type: `${group}.list options`,
                            typeHref: sdkLink(contract.id),
                            description:
                                "Use the same scope, starting position, expansions and filters as list.",
                        },
                        {
                            name: "maxPages",
                            type: "number",
                            required: false,
                            description:
                                "Stop after this many pages. Omit to continue until the last page.",
                        },
                    ],
                ],
                [
                    collect ? "Returns" : "Yields",
                    [
                        {
                            name: collect ? "result" : value,
                            type: outputType,
                            description: collect
                                ? "The final meta includes pagesFetched."
                                : "Delivered in provider order.",
                        },
                    ],
                ],
            ],
            links: `[List options](${sdkLink(contract.id)}) · [HTTP request](${apiLink(contract)}) · [Pagination](/docs/pagination)`,
            code: [
                block("ts", title, code),
                responseBlock(
                    output,
                    collect ? "Example response" : "First value",
                ),
            ],
        });
        methods.push(id);
    }
    return methods;
};

/** Document composed methods explicitly instead of inventing extra HTTP operations for them. */
export const companion = (
    page: Page,
    contract: Contract,
    result: Result,
    models: Models,
): string | undefined => {
    const upload = contract.id === "media.completeUpload";
    if (!upload && contract.id !== "pricing.list") return;
    const id = upload ? "media.upload" : "pricing.feeRates";
    const title = upload ? "Upload and register an image" : "Look up fee rates";
    // The transfer and grant are distinct and must never share a bearer token
    const args = upload
        ? '{\n    type: "image-event-logo",\n    file,\n    filename: "logo.png",\n}'
        : format(contract.options);
    const setup = upload
        ? 'import { readFile } from "node:fs/promises";\n\nconst file = new Blob([new Uint8Array(await readFile("logo.png"))], { type: "image/png" });\n'
        : "";
    const code = `${setup}const { data, error } = await eventbrite.${id}(${args});\n\n${success}`;
    page.heading(`${id}()`, anchor(id));
    page.grid({
        title,
        sdk: `eventbrite.${id}(options)`,
        description: upload
            ? "**Writes an image.** Request a grant, transfer the file to the signed destination without API credentials and register the result. A failure stops the workflow. The timeout applies separately to each request."
            : "Alias of `pricing.list()`. Use the same country, currency and optional filters.",
        tables: [
            [
                "Input",
                upload
                    ? [
                          {
                              name: "type",
                              type: "ImageType",
                              typeHref: sdkLink("media.prepareUpload"),
                              required: true,
                              description: "The intended use of the image.",
                          },
                          {
                              name: "file",
                              type: "Blob",
                              required: true,
                              description: "Image bytes to transfer once.",
                          },
                          {
                              name: "filename",
                              type: "string",
                              required: false,
                              description:
                                  "Defaults to the file name, or image for a plain Blob.",
                          },
                          {
                              name: "crop_mask",
                              type: "CropMask",
                              typeHref: "/docs/sdk-reference/types#cropmask",
                              required: false,
                              description: "Crop rectangle for registration.",
                          },
                      ]
                    : inputs(models, contract.sdkParameters, contract),
            ],
            ["Returns", returns(models, contract)],
        ],
        links:
            (upload
                ? "[Upload grant](/docs/api-reference/media#media-prepare-upload)"
                : `[List options](${sdkLink(contract.id)})`) +
            ` · [HTTP request](${apiLink(contract)})`,
        code: [block("ts", title, code), responseBlock(result)],
    });
    return id;
};

/** Preserve percent encoding and quote the payload for a POSIX shell. */
const curl = (contract: Contract): string => {
    const url = contract.route.target.split(" ")[1];
    const lines = [
        `curl --request ${contract.method.toUpperCase()} 'https://www.eventbriteapi.com/v3${url}'`,
        '--header "Authorization: Bearer $EVENTBRITE_PRIVATE_TOKEN"',
    ];
    if (contract.route.body)
        lines.push(
            "--header 'Content-Type: application/json'",
            `--data '${json(contract.route.body).replaceAll("'", "'\\''")}'`,
        );
    return lines.join(" \\\n    ");
};

/** Preserve the native envelope, including literal dotted keys and the three inventory writes. */
export const httpEntry = (
    page: Page,
    contract: Contract,
    models: Models,
    first: boolean,
    seenModels: Set<string>,
): void => {
    const method = contract.method.toUpperCase();
    const path = `/v3${contract.path}`;
    if (first) page.heading(`${method} \`${path}\``, httpAnchor(contract));
    const title = titles[contract.operationId];
    assert(title);
    const header: Field[] = [
        {
            name: "Authorization",
            type: "Bearer token",
            description: "Use a server-side access token.",
            required: true,
        },
    ];
    if (contract.route.body)
        header.push({
            name: "Content-Type",
            type: "application/json",
            description: "Send a JSON object.",
            required: true,
        });
    const retry =
        contract.method === "get" && contract.id !== "media.prepareUpload"
            ? "The SDK retries transient failures up to twice by default."
            : "The SDK sends this request once.";
    const body =
        contract.route.response === null
            ? block(
                  "http",
                  "Example response",
                  `HTTP/1.1 ${status(contract)} ${status(contract) === 204 ? "No Content" : "OK"}`,
              )
            : responseBlock(
                  contract.route.response,
                  "Example response",
                  contract.route.collection,
              );
    // One native operation may support more than one public method
    const related = [contract.id];
    if (contract.id === "pricing.list") related.push("pricing.feeRates");
    if (
        contract.id === "media.prepareUpload" ||
        contract.id === "media.completeUpload"
    )
        related.push("media.upload");
    if (
        contract.id === "teams.search" ||
        contract.id === "ticketClasses.forSale"
    )
        related.push(`${contract.group}.list`);
    const links = related.map((id) => `[${id}()](${sdkLink(id)})`);
    // Long service pages often return the same model on several reads and writes
    const model = contract.response?.$ref?.split("/").at(-1);
    const repeated = model && seenModels.has(model);
    if (model) {
        seenModels.add(model);
        links.push(
            `[${model} response fields](/docs/sdk-reference/types#${anchor(model)})`,
        );
    }
    links.push(`[Eventbrite reference](${providerLink(contract)})`);
    page.grid({
        title,
        method,
        path,
        description: `${describe(contract)} ${retry} Success returns HTTP ${status(contract)}${contract.response ? " with JSON" : " with no body in this example"}.`,
        tables: [
            ["Headers", header],
            [
                "Path parameters",
                inputs(
                    models,
                    contract.parameters.filter((p) => p.in === "path"),
                ),
            ],
            [
                "Query parameters",
                inputs(
                    models,
                    contract.parameters.filter((p) => p.in === "query"),
                ),
            ],
            [
                "Request body",
                contract.request ? fields(models, contract.request, 2) : [],
            ],
            [
                "Response",
                contract.response && !repeated
                    ? fields(models, contract.response, model ? 0 : 1)
                    : [],
            ],
        ],
        links: links.join(" · "),
        code: [block("bash", title, curl(contract)), body],
    });
};
