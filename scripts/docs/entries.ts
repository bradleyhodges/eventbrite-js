import assert from "node:assert/strict";
import type { Field } from "../../docs/src/lib/reference-types";
import {
    createClient,
    type EventbriteClient,
    EventbriteError,
} from "../../src";
import { CollectionService } from "../../src/baseApi";
import type { Contract } from "./contracts";
import {
    anchor,
    apiLink,
    describe,
    providerLink,
    type ReferenceContract,
    sdkLink,
    services,
    titles,
} from "./directory";
import { fields, inputs, label, returns } from "./fields";
import { block, type Page } from "./page";
import {
    excerptSizes,
    type RecordedError,
    recorded,
    recordedErrors,
} from "./samples";
import type { Schema } from "./schemas";

type Models = Record<string, Schema>;
type Result = Awaited<ReturnType<Contract["route"]["invoke"]>>;
const json = (value: unknown): string => JSON.stringify(value, null, 2);
const format = (options?: object): string =>
    options ? json(options).replace(/^(\s*)"([a-z_]\w*)":/gim, "$1$2:") : "";
const status = (contract: Contract): number =>
    contract.id === "ticketGroups.setForTicketClass" ? 204 : 200;
const success = "if (error) throw error;";

/** Use a specific captured response in place of the route test's minimal fixture. */
export const withResponseExample = (contract: Contract): Contract => {
    const { route, operationId } = contract;
    const response = recorded[operationId];
    return response === undefined
        ? contract
        : { ...contract, route: { ...route, response } };
};

interface ResponseBlock {
    title: string;
    json: string;
}

/** Report an excerpt's original page length independently of the total number of matches. */
const responseBlock = (
    contract: Contract,
    result: unknown,
    key = "data",
    firstValue = false,
): ResponseBlock => {
    const id = contract.operationId;
    const title = firstValue ? "First value" : "Response";
    const length = excerptSizes[id];
    if (
        length &&
        result &&
        typeof result === "object" &&
        Array.isArray(Reflect.get(result, key))
    ) {
        return {
            title: `${title} · 1 of ${length} rows`,
            json: json(result),
        };
    }
    return {
        title: Object.hasOwn(recorded, id)
            ? title
            : firstValue
              ? "Illustrative first value"
              : "Illustrative response",
        json: json(result),
    };
};

/** Keep reference builds offline, including pagination helpers and provider failures. */
const replay = (
    contract: Contract,
    failure?: RecordedError,
): EventbriteClient =>
    createClient({
        token: "example",
        fetch: async () => {
            if (failure)
                return Response.json(failure, { status: failure.status_code });
            const { response } = contract.route;
            return response === null
                ? new Response(null, { status: status(contract) })
                : Response.json(response);
        },
    });

/** Render a recorded failure either directly or through the same method as the success. */
const errorBlock = async (
    contract: Contract,
    sdk: boolean,
): Promise<ResponseBlock | undefined> => {
    const failure = recordedErrors[contract.operationId];
    if (!failure) return;
    const title = `Recorded error · HTTP ${failure.status_code}`;
    if (!sdk) return { title, json: json(failure) };
    const result = await contract.route.invoke(replay(contract, failure));
    assert(result.error instanceof EventbriteError);
    assert.equal(result.error.code, failure.error);
    assert.equal(result.error.status, failure.status_code);
    return { title, json: json(result) };
};

/** Check the service projection against this scope's exact native response. */
const example = async (contract: Contract): Promise<Result> => {
    const { route } = contract;
    const result = await route.invoke(replay(contract));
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
    contract: ReferenceContract,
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
    if (contract.id === "ticketClasses.list")
        related.push("[Tickets for sale](#ticketclassesforsale)");
    page.grid({
        id: contract.sdkAnchor,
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
        code: [
            sdkRequest(code, curl(contract)),
            responseBlock(contract, result),
            await errorBlock(contract, true),
        ],
    });
    return result;
};

/** Use one page as a bounded, reproducible example for all three traversal modes. */
export const helpers = async (
    page: Page,
    contract: ReferenceContract,
    models: Models,
): Promise<string[]> => {
    const { group, route, options } = contract;
    const type = label(
        contract.response?.properties?.[route.collection ?? ""]?.items ?? {},
    );
    const noun = services[group]?.[0].toLowerCase() ?? group;
    const service: unknown = Reflect.get(replay(contract), group);
    assert(service instanceof CollectionService, group);
    const input = { ...options, maxPages: 1 };
    const collection = await service.iterate(input);
    assert.equal(collection.error, null, contract.operationId);
    const pageResult = await service.pages(input).next();
    assert(!pageResult.done);
    const firstPage = pageResult.value;
    assert.deepEqual(collection.data, firstPage.data);
    const rows: unknown[] = [];
    for await (const item of service.stream(input)) rows.push(item);
    assert.deepEqual(rows, firstPage.data);
    const methods: string[] = [];
    for (const mode of ["iterate", "stream", "pages"]) {
        const id = `${group}.${mode}`;
        const call = `eventbrite.${id}(${format(input)})`;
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
        const output = collect ? collection : row ? rows[0] : firstPage;
        page.grid({
            id: anchor(id),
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
                sdkRequest(code, curl(contract)),
                row && !rows.length
                    ? block(
                          "text",
                          "Empty stream",
                          "The stream completes without yielding a record.",
                      )
                    : responseBlock(contract, output, "data", !collect),
            ],
        });
        methods.push(id);
    }
    return methods;
};

/** Document composed methods explicitly instead of inventing extra HTTP operations for them. */
export const companion = (
    page: Page,
    contract: ReferenceContract,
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
    page.grid({
        id: anchor(id),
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
        code: [
            sdkRequest(code, upload ? uploadCurl : curl(contract)),
            responseBlock(contract, result),
        ],
    });
    return id;
};

/** CodeRail groups adjacent fences as request tabs, with the SDK selected first. */
const sdkRequest = (code: string, command: string): string =>
    [block("ts", "Node.js", code), block("bash", "cURL", command)].join("\n\n");

// The middle request uses the signed form fields alone, never Eventbrite credentials
const uploadCurl = `# Requires Bash and jq
(
  set -euo pipefail
  api='https://www.eventbriteapi.com/v3/media/upload/'
  grant=$(curl --fail-with-body "$api?type=image-event-logo" \\
    --header "Authorization: Bearer $EVENTBRITE_PRIVATE_TOKEN")

  url=$(jq -er '.upload_url' <<< "$grant")
  case "$url" in
    https://www.eventbrite.com/*|https://s3.amazonaws.com/eventbrite-uploader-incoming-prod/) ;;
    *) exit 1 ;;
  esac
  file=$(jq -er '.file_parameter_name' <<< "$grant")
  fields=()
  while IFS= read -r field; do
    fields+=(--form-string "$field")
  done < <(jq -r '.upload_data | to_entries[] | .key + "=" + .value' <<< "$grant")
  curl --fail-with-body "$url" "\${fields[@]}" --form "$file=@logo.png;type=image/png"

  jq -ce '{upload_token}' <<< "$grant" | curl --fail-with-body "$api" \\
    --header "Authorization: Bearer $EVENTBRITE_PRIVATE_TOKEN" \\
    --header 'Content-Type: application/json' --data-binary @-
)`;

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
export const httpEntry = async (
    page: Page,
    contract: ReferenceContract,
    models: Models,
): Promise<void> => {
    const method = contract.method.toUpperCase();
    const path = `/v3${contract.path}`;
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
                  Object.hasOwn(recorded, contract.operationId)
                      ? "Response"
                      : "Illustrative response",
                  `HTTP/1.1 ${status(contract)} ${status(contract) === 204 ? "No Content" : "OK"}`,
              )
            : responseBlock(
                  contract,
                  contract.route.response,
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
    if (contract.id === "ticketClasses.forSale")
        related.push(`${contract.group}.list`);
    const links = related.map(
        (id: string) =>
            `[${id}()](${sdkLink(id, id === contract.id ? contract.sdkAnchor : undefined)})`,
    );
    // Long service pages often return the same model on several reads and writes
    const model = contract.response?.$ref?.split("/").at(-1);
    if (model) {
        links.push(
            `[${model} response fields](/docs/sdk-reference/types#${anchor(model)})`,
        );
    }
    links.push(`[Eventbrite reference](${providerLink(contract)})`);
    page.grid({
        id: contract.apiAnchor,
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
        code: [
            block("bash", "cURL", curl(contract)),
            body,
            await errorBlock(contract, false),
        ],
    });
};
