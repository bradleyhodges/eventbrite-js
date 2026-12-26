import { join, relative } from "node:path";
import ts from "typescript";
import type { EventbriteClient } from "../../src";
import { ROUTES, type Route } from "./examples";
import { createRegistry, type Registry, type Schema } from "./schemas";

export const ROOT = join(import.meta.dirname, "..", "..");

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
    event_status: "Limit the selected events by status.",
    period: "Number of date_facet intervals to include.",
    date_facet: "Time interval for each row. Use none to omit dates.",
    group_by: "Report grouping, such as ticket or currency.",
    timezone: "Time zone for calculating report periods.",
    filter_by: "JSON-encoded ticket or currency filters.",
    event_ids: "Comma-separated Eventbrite event IDs.",
    text_codes: "Comma-separated localisation keys.",
};

// Query and JSON fields are already native, so map only SDK path identifiers
const PATH_FIELDS: Record<string, string> = {
    user: "user_id",
    organization: "organization_id",
    event: "event_id",
    series: "event_series_id",
    attendee: "attendee_id",
    team: "team_id",
    order: "order_id",
    venue: "venue_id",
    format: "format_id",
    category: "id",
    subcategory: "subcategory_id",
    media: "media_id",
    discount: "discount_id",
    question: "question_id",
    inventoryTier: "inventory_tier_id",
    ticketGroup: "ticket_group_id",
    ticketClass: "ticket_class_id",
    webhook: "id",
    version: "version",
};
const CONTROLS = new Set([
    "input",
    "signal",
    "headers",
    "timeoutMs",
    "maxPages",
    "forSale",
    "password",
    "upload_token",
    "crop_mask",
]);
const HELPERS = new Set(["iterate", "stream", "pages"]);
const NON_PUBLIC = ts.ModifierFlags.Private | ts.ModifierFlags.Protected;

// The same category key filters tickets but identifies a path segment on a category lookup
const isIdentifier = (id: string, key: string): boolean =>
    Object.hasOwn(PATH_FIELDS, key) &&
    (key !== "category" || id === "categories.get");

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
    operationId: string;
    group: string;
    summary: string;
    method: string;
    path: string;
    parameters: Parameter[];
    sample: string;
    request?: Schema;
    response?: Schema;
    route: Route;
    /** Public arguments before the request layer adds envelopes and serialises filters. */
    options?: Record<string, unknown>;
    sdkParameters: Parameter[];
}

interface Method {
    member: ts.Symbol;
    signatures: readonly ts.Signature[];
}

/**
 * Resolve public service types and check that every HTTP method has an example.
 *
 * @returns HTTP operations, referenced wire components and the incoming webhook model.
 *
 * @throws {Error} If an example or a public service has drifted from its contract.
 */
export const readContracts = async (): Promise<{
    contracts: Contract[];
    schemas: Record<string, Schema>;
    notification: Schema;
    publicMethods: string[];
    exports: Record<string, string>;
    sdkSchemas: Record<string, Schema>;
}> => {
    // Compile the same typed examples executed by the offline route suite
    const entry = join(ROOT, "src", "index.ts");
    const examples = join(ROOT, "scripts", "docs", "examples.ts");
    const program = ts.createProgram([entry, examples], {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.ESNext,
        moduleResolution: ts.ModuleResolutionKind.Bundler,
        strict: true,
        types: ["node"],
        skipLibCheck: true,
        resolveJsonModule: true,
        noUncheckedIndexedAccess: true,
    });
    const diagnostics = ts.getPreEmitDiagnostics(program);
    if (diagnostics.length)
        throw new Error(
            ts.formatDiagnostics(diagnostics, {
                getCurrentDirectory: () => ROOT,
                getCanonicalFileName: (name: string) => name,
                getNewLine: () => "\n",
            }),
        );
    const checker = program.getTypeChecker();
    const registry = createRegistry(checker);
    const sdkRegistry = createRegistry(checker);
    const client = exportedType(program, entry, "EventbriteClient");
    const methods = new Map<string, Method>();
    const publicMethods: string[] = [];

    // The singular alias, raw transport and composed upload do not add provider routes
    for (const resource of client.getProperties()) {
        const group = resource.getName();
        if (group === "request" || group === "event") continue;
        for (const member of checker
            .getTypeOfSymbol(resource)
            .getProperties()) {
            const id = `${group}.${member.getName()}`;
            const signatures = checker
                .getTypeOfSymbol(member)
                .getCallSignatures();
            if (
                !signatures.length ||
                member.declarations?.some((node: ts.Declaration) =>
                    Boolean(ts.getCombinedModifierFlags(node) & NON_PUBLIC),
                )
            )
                continue;
            publicMethods.push(id);
            if (
                HELPERS.has(member.getName()) ||
                id === "media.upload" ||
                id === "pricing.feeRates"
            )
                continue;
            methods.set(id, { member, signatures });
        }
    }

    // A scoped list may have several examples. Every variant still needs a unique operation ID
    const pagination = registry.describe(
        exportedType(
            program,
            join(ROOT, "src", "types", "http.ts"),
            "Pagination",
        ),
    );
    const notification = registry.describe(
        exportedType(
            program,
            join(ROOT, "src", "webhooks.ts"),
            "WebhookNotification",
        ),
    );
    const missing = new Set(methods.keys());
    const contracts: Contract[] = [];
    const variants = new Set<string>();
    for (const route of ROUTES) {
        const { id, options } = await capture(route);
        const method = methods.get(id);
        if (!method) throw new Error(`Unknown HTTP example ${id}`);
        const operationId = route.variant ? `${id}.${route.variant}` : id;
        if (variants.has(operationId))
            throw new Error(`Duplicate HTTP example ${operationId}`);
        variants.add(operationId);
        missing.delete(id);
        contracts.push(
            readMethod(
                checker,
                registry,
                sdkRegistry,
                method,
                route,
                id,
                operationId,
                options,
                pagination,
            ),
        );
    }
    if (missing.size)
        throw new Error(`Missing examples for ${[...missing].join(", ")}`);
    // Preserve the public export names, including aliases and SDK-only helpers.
    const index = program.getSourceFile(entry);
    const root = index && checker.getSymbolAtLocation(index);
    if (!root) throw new Error("Missing SDK entry point.");
    const exports: Record<string, string> = {};
    for (const member of checker.getExportsOfModule(root)) {
        const symbol =
            member.flags & ts.SymbolFlags.Alias
                ? checker.getAliasedSymbol(member)
                : member;
        const file = symbol.declarations?.[0]?.getSourceFile();
        if (!file) throw new Error(`Missing declaration for ${member.name}`);
        exports[member.name] = relative(ROOT, file.fileName).replaceAll(
            "\\",
            "/",
        );
    }
    return {
        contracts,
        schemas: registry.components,
        notification,
        publicMethods,
        exports,
        sdkSchemas: sdkRegistry.components,
    };
};

/**
 * Resolve a model from its exported symbol, whether it is an interface or a type alias.
 *
 * @param program - The compiler program containing the source.
 * @param file - Absolute source path.
 * @param name - Public type to resolve.
 *
 * @returns The declared TypeScript model.
 */
const exportedType = (
    program: ts.Program,
    file: string,
    name: string,
): ts.Type => {
    const checker = program.getTypeChecker();
    const source = program.getSourceFile(file);
    const module = source && checker.getSymbolAtLocation(source);
    const symbol =
        module &&
        checker
            .getExportsOfModule(module)
            .find((item: ts.Symbol) => item.name === name);
    if (!symbol) throw new Error(`Missing exported model ${name} in ${file}`);
    return checker.getDeclaredTypeOfSymbol(symbol);
};

interface Call {
    id: string;
    options: Record<string, unknown> | undefined;
}

/**
 * Capture a typed SDK call for the code sample without credentials or network access.
 *
 * @param route - Callable example also exercised through injected Fetch.
 *
 * @returns The method name and original options before transport serialisation.
 */
const capture = async (route: Route): Promise<Call> => {
    let call: Call | undefined;
    const recorder = new Proxy({} as EventbriteClient, {
        get: (_, group: string) =>
            new Proxy(
                {},
                {
                    get:
                        (_, method: string) =>
                        (options?: Record<string, unknown>) => {
                            if (call)
                                throw new Error(
                                    `Multiple calls for ${route.target}`,
                                );
                            call = { id: `${group}.${method}`, options };
                        },
                },
            ),
    });
    await route.invoke(recorder);
    if (!call) throw new Error(`No call for ${route.target}`);
    return call;
};

/**
 * Separate path arguments, filters and request controls using the selected SDK variant.
 *
 * @param checker - Compiler for the public client.
 * @param registry - Shared native model registry.
 * @param sdkRegistry - Inputs used by TypeScript callers, isolated from the HTTP schemas.
 * @param method - Resolved public method.
 * @param route - Independently asserted HTTP fixture.
 * @param id - Service and method name.
 * @param operationId - Unique name for this scope.
 * @param options - Example options, omitted for parameterless calls.
 * @param pagination - Provider metadata component.
 *
 * @returns One wire operation before merging inventory write variants.
 */
const readMethod = (
    checker: ts.TypeChecker,
    registry: Registry,
    sdkRegistry: Registry,
    method: Method,
    route: Route,
    id: string,
    operationId: string,
    options: Call["options"],
    pagination: Schema,
): Contract => {
    const { member, signatures } = method;
    const [group] = id.split(".");
    const [verb, target] = route.target.split(" ");
    if (!group || !verb || !target) throw new Error(`Invalid example ${id}`);
    const url = new URL(target, "https://www.eventbriteapi.com");
    const parts = url.pathname.split("/");
    const parameters: Parameter[] = [];

    // Choose the same scope for both the arguments and the response of an overload.
    const candidates = signatures.flatMap((signature: ts.Signature) => {
        const [first] = signature.getParameters();
        // CollectionService uses a rest tuple to require options only for scoped endpoints
        const parameter =
            first && checker.getNonNullableType(checker.getTypeOfSymbol(first));
        const tupleItem =
            parameter &&
            checker.isTupleType(parameter) &&
            parameter.getProperty("0");
        const input = tupleItem
            ? checker.getNonNullableType(checker.getTypeOfSymbol(tupleItem))
            : parameter;
        const branches = input?.isUnion() ? input.types : input ? [input] : [];

        // Restrict union members to this path, keeping optional filters across matching branches
        const matching = branches.filter((branch: ts.Type) =>
            branch.getProperties().every((field: ts.Symbol) => {
                const name = field.name;
                if (!isIdentifier(id, name) && name !== "forSale") return true;
                if (options && Object.hasOwn(options, name))
                    return !(
                        checker.getNonNullableType(
                            checker.getTypeOfSymbol(field),
                        ).flags & ts.TypeFlags.Never
                    );
                return Boolean(field.flags & ts.SymbolFlags.Optional);
            }),
        );
        return input && !matching.length ? [] : [{ signature, matching }];
    });
    const [candidate] = candidates;
    if (!candidate || candidates.length !== 1)
        throw new Error(`Expected one matching signature for ${operationId}`);
    const { signature, matching } = candidate;

    // Bind only full path segments, even when a filter has the same example value
    for (const [name, value] of Object.entries(options ?? {})) {
        const field = PATH_FIELDS[name];
        if (!field || !isIdentifier(id, name)) continue;
        const index = parts.indexOf(String(value));
        if (index < 0)
            throw new Error(`Unbound identifier ${operationId}.${name}`);
        const key =
            group === "balance"
                ? `public_${field}`
                : group === "structuredContent" && name === "event"
                  ? "id"
                  : field;
        parts[index] = `{${key}}`;
        parameters.push({
            name: key,
            in: "path",
            required: true,
            schema: { type: typeof value === "number" ? "integer" : "string" },
            example: value,
        });
    }
    if (parts.some((part: string) => /^\d+$/.test(part)))
        throw new Error(`Unbound path value in ${operationId}`);
    parameters.push(
        ...queryParameters(checker, registry, matching, url, operationId),
    );

    // Restore only wire envelopes omitted by the service result
    const response = checker.getAwaitedType(signature.getReturnType());
    const data = response?.getProperty("data");
    if (!data) throw new Error(`Missing service data for ${id}`);
    const dataType = checker.getNonNullableType(checker.getTypeOfSymbol(data));
    const empty = Boolean(
        dataType.flags & (ts.TypeFlags.Never | ts.TypeFlags.Void),
    );
    if (empty !== (route.response === null))
        throw new Error(`Unexpected empty response for ${id}`);
    const schema = empty ? undefined : registry.describe(dataType);
    if ((schema?.type === "array") !== Boolean(route.collection))
        throw new Error(`Incorrect collection for ${id}`);
    const summary =
        ts.displayPartsToString(signature.getDocumentationComment(checker)) ||
        ts.displayPartsToString(member.getDocumentationComment(checker)) ||
        operationId;

    return {
        id,
        options,
        sdkParameters: sdkParameters(
            checker,
            sdkRegistry,
            matching,
            parameters,
            id,
        ),
        operationId,
        group,
        summary,
        route,
        parameters,
        method: verb.toLowerCase(),
        path: parts.join("/"),
        sample: `const { data, error } = await client.${id}(${options ? JSON.stringify(options, null, 4) : ""});`,
        request: route.body
            ? requestSchema(checker, registry, matching, route, id)
            : undefined,
        response:
            schema && route.collection
                ? pageSchema(registry, route.collection, schema, pagination)
                : schema,
    };
};

/**
 * Retain SDK names, input objects and scalar-or-array unions before HTTP encoding.
 * The matching HTTP operation limits the fields visible on each scoped list.
 */
const sdkParameters = (
    checker: ts.TypeChecker,
    registry: Registry,
    branches: ts.Type[],
    wire: Parameter[],
    id: string,
): Parameter[] => {
    const inputs = new Map<string, Parameter>();
    for (const branch of branches) {
        for (const field of branch.getProperties()) {
            const key = field.name;
            if (
                inputs.has(key) ||
                [
                    "headers",
                    "signal",
                    "timeoutMs",
                    "maxPages",
                    "forSale",
                ].includes(key)
            )
                continue;
            const path = isIdentifier(id, key);
            const query = wire.find((p) => p.in === "query" && p.name === key);
            if (
                !path &&
                !query &&
                ![
                    "input",
                    "limit",
                    "password",
                    "crop_mask",
                    "upload_token",
                ].includes(key)
            )
                continue;
            const type = checker.getNonNullableType(
                checker.getTypeOfSymbol(field),
            );
            if (type.flags & ts.TypeFlags.Never) continue;
            // Expansion paths come from a generic constraint and scope choices span union members
            const shape =
                (key === "expand" || key === "scope") && query
                    ? query.schema
                    : registry.describe(type);
            inputs.set(key, {
                name: key,
                in: path ? "path" : "query",
                schema: shape,
                required:
                    query?.required ?? !(field.flags & ts.SymbolFlags.Optional),
                description:
                    query?.description ||
                    ts.displayPartsToString(
                        field.getDocumentationComment(checker),
                    ),
            });
        }
    }
    return [...inputs.values()];
};

/**
 * Read only the filters exposed on this scope, preserving their literal choices.
 *
 * @param checker - Compiler for the service options.
 * @param registry - Native schema registry.
 * @param branches - Options for the selected path.
 * @param url - URL containing tested example values.
 * @param operationId - Scoped SDK operation.
 *
 * @returns Query parameters with the same comma encoding as the transport.
 */
const queryParameters = (
    checker: ts.TypeChecker,
    registry: Registry,
    branches: ts.Type[],
    url: URL,
    operationId: string,
): Parameter[] => {
    const params = new Map<string, Parameter>();
    const configurable =
        operationId === "events.list.organization" ||
        operationId === "discounts.list";
    for (const branch of branches) {
        for (const field of branch.getProperties()) {
            const key = field.name;
            if (CONTROLS.has(key) || isIdentifier(operationId, key)) continue;
            if (operationId === "teams.list" && key === "term") continue;
            if (operationId === "roles.list" && key === "page") continue;
            if (
                operationId === "seatMaps.list" &&
                (key === "page" || key === "continuation")
            )
                continue;
            if (key === "limit" && !configurable) continue;
            const name = key === "limit" ? "page_size" : key;
            if (params.has(name)) continue;
            const type = checker.getNonNullableType(
                checker.getTypeOfSymbol(field),
            );
            if (type.flags & ts.TypeFlags.Never) continue;

            // The SDK accepts a scalar or a list. HTTP uses a single comma-delimited parameter
            if (name === "expand") {
                for (const field of expansions(checker, type, url))
                    params.set(field.name, field);
                continue;
            }
            const shape = registry.describe(type);
            // The discount scope discriminates several input shapes on the same path
            if (key === "scope" && shape.enum) {
                const values = new Set(shape.enum);
                for (const candidate of branches) {
                    const scope = candidate.getProperty(key);
                    if (!scope) continue;
                    const choices = registry.describe(
                        checker.getTypeOfSymbol(scope),
                    );
                    for (const choice of choices.enum ?? []) values.add(choice);
                }
                shape.enum = [...values];
            }
            const array = shape.anyOf?.find(
                (item: Schema) => item.type === "array",
            );
            const schema =
                array && !shape.anyOf?.some((item: Schema) => item.enum)
                    ? array
                    : shape;
            const multi = schema.type === "array" || Boolean(array);
            const value = url.searchParams.get(name);
            const required = branches.every((candidate: ts.Type) => {
                const property = candidate.getProperty(key);
                return property && !(property.flags & ts.SymbolFlags.Optional);
            });
            params.set(name, {
                name,
                in: "query",
                required,
                schema,
                explode: multi ? false : undefined,
                example:
                    value === null
                        ? undefined
                        : multi
                          ? value.split(",")
                          : schema.type === "number"
                            ? Number(value)
                            : schema.type === "boolean"
                              ? value === "true"
                              : value,
                description:
                    operationId === "discounts.list" && name === "event_id"
                        ? "Required when the discount scope is event."
                        : FILTERS[name],
            });
        }
    }
    for (const name of url.searchParams.keys()) {
        if (!params.has(name))
            throw new Error(`Undocumented filter ${operationId}.${name}`);
    }
    return [...params.values()];
};

/**
 * Describe both forms of expansion from the resource constraint on the selector.
 *
 * @param checker - Compiler for the expansion parameter.
 * @param type - The SDK's selection type, including the optional v2 map.
 * @param url - The example URL containing selected expansions.
 *
 * @returns Comma-separated v1 paths and the supported v2 resource keys.
 */
const expansions = (
    checker: ts.TypeChecker,
    type: ts.Type,
    url: URL,
): Parameter[] => {
    const constraint = checker.getBaseConstraintOfType(type) ?? type;
    const members = constraint.isUnion() ? constraint.types : [constraint];
    const map = members.find(
        (item) => item.aliasSymbol?.name === "ExpansionMap",
    );
    const fields = new Map([["expand", constraint]]);
    for (const field of map?.getProperties() ?? [])
        fields.set(
            `expand.${field.name}`,
            checker.getNonNullableType(checker.getTypeOfSymbol(field)),
        );

    // Scalar literals and their array forms have the same allowed values on the wire
    return [...fields].map(([name, field]) => {
        const values = (field.isUnion() ? field.types : [field]).flatMap(
            (item) => (item.isStringLiteral() ? [item.value] : []),
        );
        if (!values.length)
            throw new Error(`Missing expansion fields for ${name}`);
        return {
            name,
            in: "query",
            required: false,
            explode: false,
            schema: { type: "array", items: { type: "string", enum: values } },
            example: url.searchParams.get(name)?.split(","),
            description:
                name === "expand"
                    ? "Comma-separated paths, up to four levels deep."
                    : "Comma-separated fields for this resource. Omit the plain expand parameter when using this form.",
        };
    });
};

/**
 * Restore the native collection key and preserve provider-specific paging layouts.
 *
 * @param registry - Component registry containing the pagination model.
 * @param key - The native collection key asserted by the route test.
 * @param rows - The public data array schema.
 * @param pagination - Reference to the provider's pagination model.
 *
 * @returns A wire collection, with no SDK metadata or result wrapper.
 */
const pageSchema = (
    registry: Registry,
    key: string,
    rows: Schema,
    pagination: Schema,
): Schema => {
    const properties: Record<string, Schema> = { [key]: rows };
    if (key !== "seatmaps") properties.pagination = pagination;
    if (key === "ticket_classes") properties.waitlist_held = { type: "number" };
    if (key === "fee_rates")
        Object.assign(properties, registry.components.Pagination?.properties);
    if (["formats", "categories", "subcategories"].includes(key))
        properties.locale = { type: "string" };
    return { type: "object", properties, required: [key] };
};

/**
 * Use the public input type for mutations, adding only documented HTTP transformations.
 *
 * @param checker - Compiler for serialisable input types.
 * @param registry - Component registry used by request and response models.
 * @param branches - Options for the current mutation.
 * @param route - The tested native envelope.
 * @param id - Qualified SDK operation.
 *
 * @returns The complete JSON body, including provider wrappers.
 */
const requestSchema = (
    checker: ts.TypeChecker,
    registry: Registry,
    branches: ts.Type[],
    route: Route,
    id: string,
): Schema => {
    const options = branches[0];
    if (!options) throw new Error(`Missing options for ${id}`);

    /** Resolve a top-level options property without propagating optional undefined values. */
    const describe = (name: string): Schema => {
        const input = options.getProperty(name);
        if (!input) throw new Error(`Missing ${id}.${name}`);
        return registry.describe(
            checker.getNonNullableType(checker.getTypeOfSymbol(input)),
        );
    };

    // Two APIs accept named scalar options instead of an input object
    if (id === "media.completeUpload")
        return {
            type: "object",
            required: ["upload_token"],
            properties: {
                upload_token: describe("upload_token"),
                crop_mask: describe("crop_mask"),
            },
        };
    if (id === "teams.checkPassword")
        return {
            type: "object",
            required: ["password"],
            properties: { password: describe("password") },
        };

    const input = describe("input");
    if (route.envelope)
        return {
            type: "object",
            properties: { [route.envelope]: input },
            required: [route.envelope],
        };
    if (id !== "teams.create" && id !== "webhooks.create") return input;

    // These endpoints add a path ID or convert action arrays to a single string
    const component = input.$ref?.split("/").at(-1);
    const base = component ? registry.components[component] : input;
    if (!base?.properties)
        throw new Error(`Missing native properties for ${id}`);
    if (id === "teams.create")
        return {
            ...base,
            properties: {
                ...base.properties,
                public_event_id: { type: "string" },
            },
            required: [...(base.required ?? []), "public_event_id"],
        };
    return {
        ...base,
        properties: {
            ...base.properties,
            actions: {
                type: "string",
                description: "Comma-separated action names.",
            },
        },
    };
};
