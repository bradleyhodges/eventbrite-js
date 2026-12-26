import type { Field } from "../../docs/src/lib/reference-types";
import type { Contract, Parameter } from "./contracts";
import { fieldDescription } from "./field-descriptions";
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
        description: schema.description ?? fieldDescription(name, schema.type),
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
): Field[] => {
    const rows = [...parameters]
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
                    : (parameterDescriptions[p.name] ?? field.description));
            if (p.name === "last_item_seen")
                field.description =
                    "Resume after the last item processed. Include changed_since with this filter.";
            if (p.name === "page") {
                field.defaultValue = "1";
                field.description =
                    "Page number to request. Omit when using a continuation token.";
            }
            if (sdk && p.name === "expand") {
                field.type = "string | string[] | object";
                field.typeHref = "/docs/expansions";
                field.description =
                    "Related resources to include in the response. Accepts a path, an array of paths or a map by resource type.";
            }
            if (
                sdk &&
                p.name === "limit" &&
                !sdk.parameters.some((param) => param.name === "page_size")
            ) {
                field.defaultValue = "50";
                field.description =
                    "Eventbrite returns 50 records per page. Omit limit or pass 50.";
            }
            return field;
        });

    if (!sdk || !rows.length) return rows;
    return [
        {
            name: "params",
            type: "object",
            required: rows.some((field) => field.required),
            description: "Object parameter. Expand to see child parameters.",
            children: rows,
        },
    ];
};

const parameterDescriptions: Record<string, string> = {
    input: "Fields to send in the request body.",
    status: "Filter results by status.",
    term: "Team name to search for.",
    password: "Password to check for the team.",
    name_filter: "Filter events by name.",
    currency_filter: "Filter events by currency.",
    series_filter: "Choose which recurring events to include.",
    venue_filter: "Filter events by venue.",
    organizer_filter: "Filter events by organiser.",
    inventory_type_filter: "Filter events by inventory type.",
    event_group_id: "Event group to include.",
    collection_id: "Collection to include.",
    event_ids_to_exclude: "Events to leave out of the results.",
    collection_ids_to_exclude: "Collections to leave out of the results.",
    refund_request_statuses:
        "Include orders with these refund request statuses.",
    width: "Image width in pixels.",
    height: "Image height in pixels.",
    upload_token: "Token from the upload instructions.",
    crop_mask: "Rectangle to crop from the uploaded image.",
    ticket_group_id: "Ticket group to apply.",
    hold_ids: "Inventory holds to include.",
    code_filter: "Filter discounts by code.",
    scope: "Where the discount applies.",
    start_date: "Start of the reporting period.",
    end_date: "End of the reporting period.",
    date_facet: "Date field used to group results.",
    venue_name_filter: "Filter by venue name.",
    count_against_event_capacity:
        "Whether these tickets count towards event capacity.",
};

/** Keep the SDK result envelope separate from the native response, including empty successes. */
export const returns = (
    models: Models,
    contract: Contract,
    collected = false,
): Field[] => {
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
    if (result) data.type += " | null";
    delete data.required;
    data.description = key
        ? collected
            ? "Flat array containing every loaded record."
            : "Records for the requested page."
        : result
          ? "Response body on success."
          : "This request returns no response body.";
    return [
        data,
        {
            name: "error",
            type: "EventbriteError | null",
            typeHref: "/docs/sdk-reference/types#eventbriteerror",
            description: "Typed SDK error when the request fails.",
        },
        {
            name: "count",
            type: key ? "number | null" : "null",
            description: key
                ? "Total matching records across all pages, when available."
                : "Only list methods return a count.",
        },
        {
            name: "meta",
            type: key
                ? collected
                    ? "(EventbritePageMeta & { pagesFetched: number }) | null"
                    : "EventbritePageMeta | null"
                : "null",
            ...(key && {
                typeHref: "/docs/sdk-reference/types#eventbritepagemeta",
            }),
            description: key
                ? collected
                    ? "Final page position and number of pages loaded."
                    : "Pagination metadata."
                : "Only list methods return pagination metadata.",
        },
    ];
};
