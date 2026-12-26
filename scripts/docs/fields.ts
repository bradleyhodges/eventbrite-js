import type { Field } from "../../docs/src/lib/reference-types";
import type { Contract, Parameter } from "./contracts";
import type { Schema } from "./schemas";

type Models = Record<string, Schema>;
const typeName = (schema: Schema): string | undefined =>
    schema.$ref?.split("/").at(-1);

/** Keep union branches and array element names visible, even when details are folded. */
export const label = (schema: Schema): string => {
    if (schema.anyOf) return [...new Set(schema.anyOf.map(label))].join(" | ");
    if (schema.items) return `${label(schema.items)}[]`;
    if (schema.additionalProperties)
        return `Record<string, ${label(schema.additionalProperties)}>`;
    return typeName(schema) ?? schema.type ?? "unknown";
};

const choices = (schema: Schema): string[] =>
    schema.enum?.map(String) ??
    schema.anyOf?.flatMap(choices) ??
    (schema.items ? choices(schema.items) : []);

/** Render one level at a time. Following a model link takes the reader to its full definition. */
export const fields = (models: Models, schema: Schema, depth = 1): Field[] => {
    const resolved = models[typeName(schema) ?? ""] ?? schema;
    return Object.entries(resolved.properties ?? {}).map(([name, field]) =>
        describeField(
            models,
            name,
            field,
            resolved.required?.includes(name) ?? false,
            depth,
        ),
    );
};

const describeField = (
    models: Models,
    name: string,
    schema: Schema,
    required: boolean,
    depth: number,
): Field => {
    const branch =
        schema.anyOf?.find((option) => option.type !== "null") ?? schema;
    const target = branch.items ?? branch;
    const model = typeName(target);
    const children = depth > 0 ? fields(models, target, depth - 1) : [];
    const values = [...new Set(choices(schema))];
    return {
        name,
        type: label(schema),
        required,
        description: schema.description ?? "",
        ...(model && {
            typeHref: `/docs/sdk-reference/types#${model.toLowerCase()}`,
        }),
        ...(children.length > 0 && { children }),
        ...(values.length > 0 && { values }),
    };
};

/** Path identifiers precede filters, regardless of the order of the TypeScript intersections. */
export const inputs = (
    models: Models,
    parameters: Parameter[],
    sdk?: Contract,
): Field[] =>
    [...parameters]
        .sort((a, b) => Number(b.required) - Number(a.required))
        .map((p) => {
            const field = describeField(
                models,
                p.name,
                p.schema,
                p.required,
                p.name === "input" ? 2 : 1,
            );
            const id = p.name.replace(/_id$/, "").replaceAll("_", " ");
            field.description =
                p.description ||
                (p.in === "path"
                    ? `Eventbrite ${id} identifier.`
                    : field.description);
            if (sdk && p.name === "expand") {
                field.type = "string | string[] | object";
                field.typeHref = "/docs/expansions";
                field.description =
                    "Use a path, an array of paths or a map keyed by resource type. The values below are individual paths.";
            }
            if (
                sdk &&
                p.name === "limit" &&
                !sdk.parameters.some((param) => param.name === "page_size")
            ) {
                field.defaultValue = "50";
            }
            return field;
        });

export const controls: Field[] = [
    {
        name: "headers",
        type: "HeadersInit",
        description:
            "Additional headers for this call. Authentication belongs to the client.",
        required: false,
    },
    {
        name: "signal",
        type: "AbortSignal | null",
        description: "Cancel the request and pending retry delays.",
        required: false,
    },
    {
        name: "timeoutMs",
        type: "number",
        description:
            "Milliseconds per attempt. Inherits the client timeout, initially 15,000.",
        required: false,
    },
];

/** Keep the SDK result envelope separate from the native response, including empty successes. */
export const returns = (models: Models, contract: Contract): Field[] => {
    const key = contract.route.collection;
    const result = key
        ? contract.response?.properties?.[key]
        : contract.response;
    const data = describeField(
        models,
        "data",
        result ?? { type: "null" },
        true,
        1,
    );
    data.description = key
        ? `Rows from the native ${key} array.`
        : result
          ? "The response on success."
          : "No response body. Check error for success.";
    return [
        data,
        {
            name: "error",
            type: "EventbriteError | null",
            description: "On failure, the other three fields are null.",
        },
        {
            name: "count",
            type: key ? "number | null" : "null",
            description: key
                ? "Total matches across pages, if known. Zero is a valid total."
                : "Single operation.",
        },
        {
            name: "meta",
            type: key ? "EventbritePageMeta | null" : "null",
            description: key
                ? "Page, limit, total, pageCount, hasMore, continuation and optional locale."
                : "No page position.",
        },
    ];
};
