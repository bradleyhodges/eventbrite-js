import { join } from "node:path";
import ts from "typescript-compiler";
import type { Sdk } from "../../src";
import { ROUTES } from "./examples";
import {
    createRegistry,
    type Registry,
    type Schema,
    wireName,
} from "./schemas";

export const ROOT = join(import.meta.dirname, "..");

const FILTERS: Record<string, string> = {
    page: "One-based page number. Omit when resuming with a continuation.",
    continuation: "Opaque continuation from the previous page.",
    page_size:
        "Number of records to request on endpoints that allow custom sizes.",
    changed_since: "UTC timestamp for incremental imports.",
    last_item_seen: "Resume after the last item processed.",
    event_id: "Limit the request to one event.",
    venue_id: "Limit the request to one venue.",
    as_owner: "Request the organiser's view when the token has permission.",
    include_all:
        "Include built-in questions missing from the event's registration form.",
    include_holds: "Include inventory reserved for holds.",
    only_public: "Restrict results to publicly listed events.",
    only_emails: "Limit orders to the supplied buyer email addresses.",
    exclude_emails: "Exclude orders from the supplied buyer email addresses.",
    attendee_ids: "Limit results to specific registrations.",
    show_series_parent: "Include recurring series parents in the results.",
    time_filter: "Select past, current and future, or all events.",
    order_by: "Sort field and direction for this result set.",
    "start_date.range_start": "Lower bound for the event start date.",
    "start_date.range_end": "Upper bound for the event start date.",
    refund_reason_code: "The proposed reason used to assess fee retention.",
    total_refund_amount: "The proposed refund amount for the policy check.",
    country: "Two-letter country code for the pricing market.",
    currency: "Three-letter currency code.",
    pos: "Point of sale used to determine ticket availability.",
    purpose: "Choose the event listing or the separate online event page.",
    locale: "Locale used to resolve the requested wording.",
    group_by: "Report grouping, such as ticket or currency.",
    timezone: "Time zone for calculating report periods.",
    filter_by: "JSON-encoded ticket or currency filters.",
    event_ids: "Comma-separated Eventbrite event IDs.",
    text_codes: "Comma-separated localisation keys.",
};

interface Example {
    target: string;
    args: unknown[];
    body?: object;
}

export interface Parameter {
    name: string;
    in: "path" | "query";
    required: boolean;
    schema: Schema;
    description?: string;
    example?: unknown;
    explode?: boolean;
}

export interface Contract {
    id: string;
    group: string;
    summary: string;
    result: string;
    guidance: string[];
    failure?: string;
    deprecated?: string;
    remarks?: string;
    method: string;
    path: string;
    parameters: Parameter[];
    sample: string;
    request?: Schema;
    body?: object;
    response?: Schema;
}

/**
 * Resolve all public resource signatures using the package source and its JSDoc.
 *
 * @returns The HTTP contracts and the schema components they reference.
 *
 * @throws {Error} If a method has no example or an example has no corresponding method.
 */
export const readContracts = async (): Promise<{
    contracts: Contract[];
    schemas: Record<string, Schema>;
    notification: Schema;
}> => {
    // Compile only SDK source so generation is independent of consumer projects
    const entry = join(ROOT, "src", "index.ts");
    const program = ts.createProgram([entry], {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.ESNext,
        moduleResolution: ts.ModuleResolutionKind.Bundler,
        strict: true,
        types: [],
        skipLibCheck: true,
    });
    const checker = program.getTypeChecker();
    const sdk = program
        .getSourceFile(entry)
        ?.statements.find(
            (node): node is ts.InterfaceDeclaration =>
                ts.isInterfaceDeclaration(node) && node.name.text === "Sdk",
        );
    if (!sdk) throw new Error("Missing public Sdk interface.");

    // Require an example for each public method except the raw request and composed upload
    const registry = createRegistry(checker);
    const examples = await collectExamples();
    const contracts: Contract[] = [];
    for (const resource of checker.getTypeAtLocation(sdk).getProperties()) {
        const group = resource.getName();
        if (group === "request") continue;
        for (const member of checker
            .getTypeOfSymbol(resource)
            .getProperties()) {
            const id = `${group}.${member.getName()}`;
            const signature = checker
                .getTypeOfSymbol(member)
                .getCallSignatures()[0];
            if (!signature || id === "media.upload") continue;

            // Fail on drift in either direction, including removed or renamed SDK calls
            const example = examples.get(id);
            if (!example) throw new Error(`Missing HTTP example for ${id}`);
            contracts.push(
                readMethod(
                    checker,
                    registry,
                    member,
                    signature,
                    group,
                    example,
                ),
            );
            examples.delete(id);
        }
    }
    if (examples.size)
        throw new Error(`Unknown examples ${[...examples.keys()].join(", ")}`);

    // Notifications arrive outside the authenticated client but share the webhook models
    const webhook = program
        .getSourceFile(join(ROOT, "src", "webhooks.ts"))
        ?.statements.find(
            (node): node is ts.InterfaceDeclaration =>
                ts.isInterfaceDeclaration(node) &&
                node.name.text === "WebhookNotification",
        );
    if (!webhook) throw new Error("Missing webhook notification interface.");
    const notification = registry.describe(checker.getTypeAtLocation(webhook));
    return { contracts, schemas: registry.components, notification };
};

/**
 * Record typed example calls without constructing a client or accessing the network.
 *
 * @returns The operation name, original SDK arguments and tested HTTP payload for each call.
 *
 * @throws {Error} If the same SDK method appears twice.
 */
const collectExamples = async (): Promise<Map<string, Example>> => {
    const examples = new Map<string, Example>();

    // The route tests send the same arguments through the real SDK and check the wire result
    for (const [target, invoke, body] of ROUTES) {
        const client = new Proxy({} as Sdk, {
            get: (_, group: string) =>
                new Proxy(
                    {},
                    {
                        get:
                            (_, method: string) =>
                            async (...args: unknown[]) => {
                                const id = `${group}.${method}`;
                                if (examples.has(id))
                                    throw new Error(
                                        `Duplicate SDK example ${id}`,
                                    );
                                examples.set(id, { target, args, body });
                            },
                    },
                ),
        });
        await invoke(client);
    }
    return examples;
};

/**
 * Combine a method's documentation and resolved types with its tested request.
 *
 * @param checker - The compiler that owns the signature.
 * @param registry - Shared wire schema converter.
 * @param member - The public SDK method or callable media property.
 * @param signature - The method's resolved call signature.
 * @param group - Its property name on the SDK client.
 * @param example - The synthetic request verified by the route suite.
 *
 * @returns A documented operation before merging shared HTTP routes.
 *
 * @throws {Error} If documentation or an expected parameter is missing.
 */
const readMethod = (
    checker: ts.TypeChecker,
    registry: Registry,
    member: ts.Symbol,
    signature: ts.Signature,
    group: string,
    example: Example,
): Contract => {
    // Callable media properties carry their comments on the symbol, not the function type
    const id = `${group}.${member.getName()}`;
    const summary = ts.displayPartsToString(
        member.getDocumentationComment(checker),
    );
    const tags = member.getJsDocTags(checker);

    /**
     * Join a wrapped JSDoc tag into one paragraph for the operation description.
     *
     * @param name - The tag to read from this member.
     *
     * @returns The first matching tag's text or an empty string.
     */
    const tag = (name: string): string =>
        ts
            .displayPartsToString(
                tags.find((entry) => entry.name === name)?.text,
            )
            .replace(/\s+/g, " ")
            .trim();

    // Require meaningful method documentation before publishing any generated operation
    const result = tag("returns");
    if (!summary || !result)
        throw new Error(`Incomplete documentation for ${id}`);

    // Match named arguments to the example's path and query before serialising the body
    const [verb, target] = example.target.split(" ");
    const url = new URL(target, "https://www.eventbriteapi.com");
    const parts = url.pathname.split("/");
    const parameters: Parameter[] = [];
    const guidance: string[] = [];
    const fields = signature.getParameters();
    const docs = tags.filter((entry) => entry.name === "param");
    if (fields.length !== docs.length)
        throw new Error(`Missing parameter documentation for ${id}`);

    // Preserve the signature's order in both parameter descriptions and sample arguments
    for (const [index, field] of fields.entries()) {
        const name = field.getName();
        const comment = ts
            .displayPartsToString(docs[index].text)
            .replace(/\s+/g, " ");
        if (!comment.startsWith(`${name} `))
            throw new Error(`Parameter order mismatch for ${id}.${name}`);
        const description = comment.slice(name.length).replace(/^\s*-?\s*/, "");
        const type = checker.getNonNullableType(checker.getTypeOfSymbol(field));

        // Include method-specific advice while keeping shared request controls in the guide
        if (name !== "options" || !description.endsWith("request controls."))
            guidance.push(`- \`${name}\` — ${description}`);

        // Optional filters live inside options.query while mandatory filters are separate arguments
        if (name === "options" || name === "filters") {
            const query = type.getProperty("query");
            const filters =
                name === "filters"
                    ? type
                    : query &&
                      checker.getNonNullableType(
                          checker.getTypeOfSymbol(query),
                      );
            if (filters)
                parameters.push(
                    ...queryParameters(checker, registry, filters, url, id),
                );
            continue;
        }

        // Only scalar arguments can occupy a complete path segment or a named query key
        const value = example.args[index];
        if (typeof value !== "string" && typeof value !== "number") continue;
        const position = parts.indexOf(String(value));
        if (position !== -1) {
            const key = wireName(name);
            parts[position] = `{${key}}`;
            parameters.push({
                name: key,
                in: "path",
                required: true,
                schema: { type: "string" },
                description,
                example: String(value),
            });
        } else if (url.searchParams.has(name)) {
            parameters.push({
                name,
                in: "query",
                required: true,
                schema: registry.describe(type),
                description,
                example: value,
            });
        }
    }

    // Reject unbound fixture IDs before publishing a concrete URL as a route template
    if (parts.some((part) => /^\d+$/.test(part)))
        throw new Error(`Unbound path value in ${id}`);
    const response = checker.getAwaitedType(signature.getReturnType());
    if (!response) throw new Error(`Unknown response for ${id}`);
    const args = example.args
        .map((arg) => JSON.stringify(arg, null, 4))
        .join(", ");
    const schema =
        response.flags & ts.TypeFlags.Void
            ? undefined
            : registry.describe(response);

    // Pricing returns flat pagination metadata that BaseApi normalises for SDK consumers
    if (id === "pricing.feeRates" && schema?.properties) {
        delete schema.properties.pagination;
        Object.assign(
            schema.properties,
            registry.components.Pagination.properties,
        );
    }

    return {
        id,
        group,
        summary,
        result,
        guidance,
        failure: tag("throws") || undefined,
        deprecated: tag("deprecated") || undefined,
        remarks: tag("remarks") || undefined,
        method: verb.toLowerCase(),
        path: parts.join("/"),
        parameters,
        sample: `${schema ? "const result = " : ""}await client.${id}(${args});`,
        request:
            example.body && requestSchema(checker, registry, signature, id),
        body: example.body,
        response: schema,
    };
};

/**
 * Collect filters across every branch of a discriminated query type.
 *
 * @param checker - Compiler for the resolved field declarations.
 * @param registry - Schema converter for filter values.
 * @param filters - Required method filters or the optional query object.
 * @param url - The tested URL containing sample query values.
 * @param id - The public method name for endpoint-specific constraints.
 *
 * @returns Query parameters with comma-separated list encoding.
 */
const queryParameters = (
    checker: ts.TypeChecker,
    registry: Registry,
    filters: ts.Type,
    url: URL,
    id: string,
): Parameter[] => {
    const params = new Map<string, Parameter>();
    const branches = filters.isUnion() ? filters.types : [filters];

    // A field required on one branch can still be absent from other scopes
    for (const branch of branches) {
        for (const field of branch.getProperties()) {
            const name = field.getName();
            if (
                params.has(name) ||
                (id === "orders.listByUser" && name === "page_size")
            )
                continue;
            const common = filters.getProperty(name);
            const type = checker.getNonNullableType(
                checker.getTypeOfSymbol(common ?? field),
            );
            const schema = registry.describe(type);

            // A string or a list is the same comma-delimited value on the wire
            const array = schema.anyOf?.find((item) => item.type === "array");
            const value = url.searchParams.get(name);
            params.set(name, {
                name,
                in: "query",
                schema:
                    array && schema.anyOf?.some((item) => item.enum)
                        ? schema
                        : (array ?? schema),
                required: Boolean(
                    common && !(common.flags & ts.SymbolFlags.Optional),
                ),
                explode: array || schema.type === "array" ? false : undefined,
                example:
                    value && array
                        ? value.split(",")
                        : value && schema.type === "number"
                          ? Number(value)
                          : (value ?? undefined),
                description:
                    id === "discounts.listByOrganization" && name === "event_id"
                        ? "Required when the discount scope is event."
                        : FILTERS[name],
            });
        }
    }
    return [...params.values()];
};

/**
 * Read the actual POST argument so API wrappers follow changes to the SDK.
 *
 * @param checker - Compiler for the method implementation.
 * @param registry - Schema converter shared by requests and responses.
 * @param signature - Public method containing the POST or submission.
 * @param id - Qualified name used to identify custom serialisers.
 *
 * @returns The complete JSON body schema, including the resource envelope.
 *
 * @throws {Error} If a write has no identifiable body expression.
 */
const requestSchema = (
    checker: ts.TypeChecker,
    registry: Registry,
    signature: ts.Signature,
    id: string,
): Schema => {
    // Media completion is a closure behind an interface rather than a class method
    if (id === "media.completeUpload") {
        const crop = checker.getTypeOfSymbol(signature.getParameters()[1]);
        return {
            type: "object",
            required: ["upload_token"],
            properties: {
                upload_token: { type: "string" },
                crop_mask: registry.describe(crop),
            },
        };
    }

    // Follow the argument sent to BaseApi rather than guessing a wrapper from its name
    const declaration = signature.getDeclaration();
    const expression = ts.isMethodDeclaration(declaration)
        ? declaration.body?.statements.find(ts.isReturnStatement)?.expression
        : undefined;
    if (
        !expression ||
        !ts.isCallExpression(expression) ||
        !expression.arguments[1]
    )
        throw new Error(`Cannot identify request body for ${id}`);
    const body = registry.describe(
        checker.getTypeAtLocation(expression.arguments[1]),
    );

    // Webhook action arrays become one comma-separated string before transmission
    if (id.startsWith("webhooks.")) {
        const webhook = registry.components.WebhookInput;
        if (webhook.properties)
            webhook.properties.actions = {
                type: "string",
                description: "Comma-separated action names.",
            };
    }
    return body;
};
