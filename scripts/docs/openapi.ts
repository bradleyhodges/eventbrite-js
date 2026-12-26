import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { validate } from "@scalar/openapi-parser";
import {
    type Contract,
    type Parameter,
    ROOT,
    readContracts,
} from "./contracts";
import type { Schema } from "./schemas";

const PROVIDER = "https://www.eventbrite.com";
const SOURCE = `${PROVIDER}/platform/new/api`;
const JSON_TYPE = "application/json";
const ERROR = { $ref: "#/components/schemas/ApiError" };
const EXPAND = { $ref: "#/components/parameters/Expand" };
const ERROR_STATUSES = {
    "400": "Check the submitted arguments and field errors.",
    "401": "Check the bearer token or reconnect the affected account.",
    "403": "The account lacks access to this operation.",
    "404": "The resource could not be found.",
    "429": "Wait for the reported delay before retrying a read.",
    "5XX": "Eventbrite could not complete the request.",
    default: "Unexpected provider failure.",
};
const SECURITY = {
    bearer: {
        type: "http",
        scheme: "bearer",
        description:
            "Supply a private token or an authorised account's access token.",
    },
    oauth: {
        type: "oauth2",
        description:
            "Use the app API key as the client ID. Redeem codes on the server only.",
        flows: {
            authorizationCode: {
                authorizationUrl: `${PROVIDER}/oauth/authorize`,
                tokenUrl: `${PROVIDER}/oauth/token`,
                scopes: {},
            },
            implicit: {
                authorizationUrl: `${PROVIDER}/oauth/authorize`,
                scopes: {},
            },
        },
    },
};

interface Operation {
    operationId: string;
    tags: string[];
    summary: string;
    description: string;
    deprecated?: boolean;
    "x-sdk-methods": string[];
    "x-codeSamples": { lang: string; label: string; source: string }[];
    parameters: (Parameter | typeof EXPAND)[];
    requestBody?: {
        required: boolean;
        content: Record<
            string,
            { schema: Schema; examples: Record<string, object> }
        >;
    };
    responses: Record<
        string,
        {
            $ref?: string;
            description?: string;
            content?: Record<string, { schema: Schema }>;
        }
    >;
}

interface Reference {
    openapi: "3.1.0";
    info: { title: string; version: string; description: string };
    externalDocs: { url: string; description: string };
    servers: { url: string }[];
    security: Record<string, string[]>[];
    tags: { name: string }[];
    paths: Record<string, Record<string, Operation>>;
    webhooks: Record<string, object>;
    components: {
        securitySchemes: typeof SECURITY;
        parameters: Record<string, object>;
        responses: Record<string, object>;
        schemas: Record<string, Schema & { example?: object }>;
    };
}

/**
 * Generate and validate the complete Eventbrite wire contract without API access.
 *
 * @returns An OpenAPI document with SDK examples and the package's integration guide.
 *
 * @throws {Error} If coverage, schema resolution or OpenAPI validation fails.
 */
export const generateOpenApi = async (): Promise<Reference> => {
    // Use the same integration guide in the package and the interactive reference
    const [{ contracts, schemas, notification }, readme] = await Promise.all([
        readContracts(),
        readFile(join(ROOT, "README.md"), "utf8"),
    ]);
    const description = readme
        .replace(/\r/g, "")
        .split("## Development")[0]
        .replace(/^# Eventbrite v3\s*/, "")
        .replace("[keys.ts](./keys.ts)", "`keys.ts`")
        .replace(/^## /gm, "# ")
        .trim();

    // OpenAPI permits only one operation per HTTP verb at each path
    const routes = new Map<string, Contract[]>();
    for (const contract of contracts) {
        const key = `${contract.method} ${contract.path}`;
        const variants = routes.get(key) ?? [];
        variants.push(contract);
        routes.set(key, variants);
    }
    const paths: Record<string, Record<string, Operation>> = {};
    for (const variants of routes.values()) {
        const { path, method } = variants[0];
        paths[path] ??= {};
        paths[path][method] = operation(variants);
    }

    // Keep provider failures distinct from the SDK's redacted EventbriteError class
    const responses = Object.fromEntries(
        Object.entries(ERROR_STATUSES).map(([code, message]) => [
            `Error${code}`,
            {
                description: message,
                headers: {
                    "X-Request-Id": { schema: { type: "string" } },
                    ...(code === "429" && {
                        "Retry-After": {
                            description: "Delay seconds or an HTTP date.",
                            schema: { type: "string" },
                        },
                    }),
                },
                content: { [JSON_TYPE]: { schema: ERROR } },
            },
        ]),
    );

    // Describe account access separately from the unauthenticated incoming notification
    const document: Reference = {
        openapi: "3.1.0",
        info: {
            title: "Eventbrite TypeScript SDK",
            version: "3.0.0",
            description,
        },
        externalDocs: { url: SOURCE, description: "Eventbrite API reference" },
        servers: [{ url: "https://www.eventbriteapi.com/v3" }],
        security: [{ bearer: [] }, { oauth: [] }],
        tags: [...new Set(contracts.map((contract) => contract.group))].map(
            (name) => ({ name }),
        ),
        paths,
        webhooks: {
            notification: {
                post: {
                    operationId: "receiveNotification",
                    tags: ["webhooks"],
                    security: [],
                    summary: "Receive an Eventbrite notification",
                    description:
                        "Validate the delivery and account before using the resource ID. Never attach a bearer token to an untrusted api_url.",
                    requestBody: {
                        required: true,
                        content: { [JSON_TYPE]: { schema: notification } },
                    },
                    responses: {
                        "200": { description: "Notification received." },
                    },
                },
            },
        },
        components: {
            securitySchemes: SECURITY,
            parameters: {
                Expand: {
                    name: "expand",
                    in: "query",
                    explode: false,
                    description:
                        "Comma-separated expansions supported by this resource. For v2, use expand.<resource> with the relevant fields.",
                    schema: { type: "array", items: { type: "string" } },
                },
            },
            responses,
            schemas: {
                ...schemas,
                ApiError: {
                    type: "object",
                    properties: {
                        status_code: { type: "integer" },
                        error: { type: "string" },
                        error_description: { type: "string" },
                        error_detail: {
                            type: "object",
                            properties: {
                                ARGUMENTS_ERROR: {
                                    type: "object",
                                    additionalProperties: {
                                        type: "array",
                                        items: { type: "string" },
                                    },
                                },
                            },
                        },
                    },
                    example: {
                        status_code: 403,
                        error: "NOT_AUTHORIZED",
                        error_description: "Insufficient permissions.",
                    },
                },
            },
        },
    };

    // Validate the serialised document so optional properties match the downloadable file
    const result = await validate(JSON.stringify(document));
    if (!result.valid)
        throw new Error(
            `Invalid OpenAPI document ${JSON.stringify(result.errors)}`,
        );
    return document;
};

/**
 * Present each SDK call on its corresponding HTTP operation, including bulk variants.
 *
 * @param variants - All calls sharing this path and verb in declaration order.
 *
 * @returns The operation's parameters, alternative payloads, responses and SDK samples.
 *
 * @throws {Error} If an unexpected route collision would hide a public method.
 */
const operation = (variants: Contract[]): Operation => {
    const first = variants[0];
    const multiple = variants.length > 1;
    if (multiple && first.id !== "inventoryTiers.create")
        throw new Error(`Unexpected shared HTTP route ${first.path}`);

    // Keep SDK arguments and results distinct from the HTTP request and response panels
    const description = variants
        .map((variant) =>
            [
                multiple ? `**client.${variant.id}**` : undefined,
                variant.summary,
                variant.deprecated,
                variant.guidance.join("\n"),
                `**Returns** ${variant.result}`,
                variant.failure ? `**Throws** ${variant.failure}` : undefined,
                variant.remarks,
            ]
                .filter(Boolean)
                .join("\n\n"),
        )
        .join("\n\n");
    const samples = variants.map(({ id, sample }) => ({
        lang: "TypeScript",
        label: `SDK · ${id}`,
        source: sample,
    }));

    // The two bulk variants can overlap, so the contract allows any matching payload
    const requests = variants.flatMap((variant) => variant.request ?? []);
    const responses = variants.flatMap((variant) => variant.response ?? []);
    const examples = Object.fromEntries(
        variants.map((variant) => [
            variant.id,
            { summary: variant.id, value: variant.body },
        ]),
    );
    const success =
        first.id === "ticketGroups.setForTicketClass" ? "204" : "200";

    return {
        operationId: multiple ? "inventoryTiers.write" : first.id,
        tags: [first.group],
        summary: multiple
            ? "inventoryTiers.create / createMany / updateMany"
            : first.id,
        description,
        deprecated: first.deprecated ? true : undefined,
        "x-sdk-methods": variants.map((variant) => variant.id),
        "x-codeSamples": samples,
        parameters:
            first.method === "get"
                ? [...first.parameters, EXPAND]
                : first.parameters,
        requestBody: requests.length
            ? {
                  required: first.id !== "events.copy",
                  content: {
                      [JSON_TYPE]: { schema: alternatives(requests), examples },
                  },
              }
            : undefined,
        responses: {
            [success]: {
                description: responses.length
                    ? "Successful Eventbrite response."
                    : "Success with no response body.",
                content: responses.length
                    ? { [JSON_TYPE]: { schema: alternatives(responses) } }
                    : undefined,
            },
            ...Object.fromEntries(
                Object.keys(ERROR_STATUSES).map((status) => [
                    status,
                    { $ref: `#/components/responses/Error${status}` },
                ]),
            ),
        },
    };
};

/**
 * Collapse identical response shapes returned by multiple SDK methods.
 *
 * @param schemas - The non-empty set of candidate bodies for the operation.
 *
 * @returns One schema or a union of distinct representations.
 */
const alternatives = (schemas: Schema[]): Schema => {
    const unique = new Map(
        schemas.map((schema) => [JSON.stringify(schema), schema]),
    );
    return unique.size === 1 ? schemas[0] : { anyOf: [...unique.values()] };
};
