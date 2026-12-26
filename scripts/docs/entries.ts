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
    services,
    titles,
} from "./directory";
import { fields, inputs, label, returns } from "./fields";
import { block, type Page } from "./page";
import type { Schema } from "./schemas";

type Models = Record<string, Schema>;
type Result = Awaited<ReturnType<Contract["route"]["invoke"]>>;
const json = (value: unknown): string => JSON.stringify(value, null, 2);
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
): { title: string; json: string } => {
    if (result && typeof result === "object") {
        const rows: unknown = Reflect.get(result, key);
        if (Array.isArray(rows) && rows.length > 5) {
            const excerpt = { ...result, [key]: rows.slice(0, 1) };
            return {
                title: `${title} · 1 of ${rows.length} rows`,
                json: json(excerpt),
            };
        }
    }
    return { title, json: json(result) };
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

const signature = (contract: Contract): string =>
    `eventbrite.${contract.id}(${contract.sdkParameters.length ? "params" : ""})`;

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
    const name = contract.route.collection ? contract.group : "result";
    const code = `const ${name} = await eventbrite.${id}(${format(contract.options)});\n\nif (${name}.error) {\n  throw ${name}.error;\n}`;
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
        sdk: signature(contract),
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

/** Use one page as a bounded, reproducible example for all three traversal modes. */
export const helpers = (
    page: Page,
    contract: Contract,
    result: Result,
    models: Models,
): string[] => {
    const { group, route, options } = contract;
    const type = label(
        contract.response?.properties?.[route.collection ?? ""]?.items ?? {},
    );
    const noun = services[group]?.[0].toLowerCase() ?? group;
    assert(Array.isArray(result.data) && result.data.length > 0);
    const methods: string[] = [];
    for (const mode of ["iterate", "stream", "pages"]) {
        const id = `${group}.${mode}`;
        const call = `eventbrite.${id}(${format({ ...options, maxPages: 1 })})`;
        const collect = mode === "iterate";
        const row = mode === "stream";
        const value = row ? "record" : "page";
        const title = collect
            ? `Load all ${noun}`
            : row
              ? `Stream ${noun}`
              : `Read ${noun} by page`;
        const description = collect
            ? `Auto-paginates ${noun} and returns one result object.`
            : row
              ? "Yields one record at a time. Break out of the loop to stop loading pages."
              : "Yields each page with its pagination metadata.";
        const code = collect
            ? `const { data, error } = await ${call};\n\n${success}`
            : `for await (const ${value} of ${call}) {\n  console.log(${row ? "record" : "page.data.length"});\n}`;
        const output = collect
            ? { ...result, meta: { ...Object(result.meta), pagesFetched: 1 } }
            : row
              ? result.data[0]
              : result;
        page.heading(`${id}()`, anchor(id));
        page.grid({
            title,
            method: contract.method.toUpperCase(),
            path: `/v3${contract.path}`,
            sdk: `eventbrite.${id}(params)`,
            description,
            tables: [
                [
                    "Input",
                    [
                        {
                            name: "params",
                            type: "object",
                            typeHref: sdkLink(contract.id),
                            required: contract.sdkParameters.some(
                                (p) => p.required,
                            ),
                            description: `Same parameters as ${contract.id}(). Set maxPages to stop after a fixed number of pages.`,
                            children: [
                                {
                                    name: "maxPages",
                                    type: "number",
                                    required: false,
                                    description:
                                        "Maximum number of pages to load.",
                                },
                            ],
                        },
                    ],
                ],
                collect
                    ? ["Returns", returns(models, contract, true)]
                    : [
                          "Yields",
                          [
                              {
                                  name: value,
                                  type: row ? type : `EventbritePage<${type}>`,
                                  description: row
                                      ? "A single record in API order."
                                      : "One page of results.",
                              },
                          ],
                      ],
            ],
            links: `[List parameters](${sdkLink(contract.id)}) · [HTTP request](${apiLink(contract)}) · [Pagination](/docs/pagination)`,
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
    return lines.join(" \\\n  ");
};

/** Preserve the native envelope, including literal dotted keys and the three inventory writes. */
export const httpEntry = (
    page: Page,
    contract: Contract,
    models: Models,
    first: boolean,
): void => {
    const method = contract.method.toUpperCase();
    const path = `/v3${contract.path}`;
    if (first) page.heading(`${method} ${path}`, httpAnchor(contract));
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
    if (model) {
        links.push(
            `[${model} response fields](/docs/sdk-reference/types#${anchor(model)})`,
        );
    }
    links.push(`[Eventbrite reference](${providerLink(contract)})`);
    page.grid({
        title,
        method,
        path,
        sdk: signature(contract),
        description: describe(contract, true),
        tables: [
            ["Request headers", header],
            [
                "Request path parameters",
                inputs(
                    models,
                    contract.parameters.filter((p) => p.in === "path"),
                ),
            ],
            [
                "Request query parameters",
                inputs(
                    models,
                    contract.parameters.filter((p) => p.in === "query"),
                ),
            ],
            [
                "Request body fields",
                contract.request ? fields(models, contract.request, 2) : [],
            ],
            [
                "Response body fields",
                contract.response
                    ? fields(models, contract.response, model ? 0 : 1)
                    : [],
            ],
        ],
        links: links.join(" · "),
        code: [block("bash", "Request", curl(contract)), body],
    });
};
