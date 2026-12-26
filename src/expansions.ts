import { EventbriteError } from "./errors";
import type { RequestOptions } from "./types";

const MAX_EXPANSION_DEPTH = 4;

/** Native expansion fields by Eventbrite resource. Keep the runtime and TS lists together. */
const fields = {
    event: [
        "logo",
        "venue",
        "organizer",
        "format",
        "category",
        "subcategory",
        "bookmark_info",
        "refund_policy",
        "ticket_availability",
        "external_ticketing",
        "music_properties",
        "publish_settings",
        "basic_inventory_info",
        "event_sales_status",
        "checkout_settings",
        "listing_properties",
        "has_digital_content",
    ],
    attendee: [
        "event",
        "order",
        "promotional_code",
        "assigned_number",
        "answers",
        "survey",
        "survey_responses",
        "assigned_unit",
        "contact_list_preferences",
    ],
    order: [
        "event",
        "attendees",
        "merchandise",
        "concierge",
        "refund_requests",
        "survey",
        "survey_responses",
        "answers",
        "ticket_buyer_settings",
        "contact_list_preferences",
    ],
    ticket_class: ["event", "image"],
    discount: ["event", "ticket_group", "reserved_seating"],
    inventory_tier: ["image"],
    seatmap: ["event", "venue", "basic_inventory_info"],
} as const;

export type ExpansionResource = keyof typeof fields;
type Field<K extends ExpansionResource> = (typeof fields)[K][number];

/** Follow only relationships that lead to another expandable object. */
const links = {
    event: {},
    order: { event: "event", attendees: "attendee" },
    attendee: { event: "event", order: "order" },
    ticket_class: { event: "event" },
    discount: { event: "event" },
    seatmap: { event: "event" },
    inventory_tier: {},
} as const satisfies {
    [K in ExpansionResource]: Partial<Record<Field<K>, ExpansionResource>>;
};

type Edges<K extends ExpansionResource> = (typeof links)[K];
type Depth = [never, 0, 1, 2, 3];
export type ExpansionPath<
    K extends ExpansionResource,
    D extends number = typeof MAX_EXPANSION_DEPTH,
> =
    | Field<K>
    | (D extends 1
          ? never
          : {
                [R in keyof Edges<K> &
                    string]: `${R}.${ExpansionPath<Edges<K>[R] & ExpansionResource, Depth[D]>}`;
            }[keyof Edges<K> & string]);

type Fields<K extends ExpansionResource> =
    | ExpansionPath<K>
    | readonly ExpansionPath<K>[];

// A v2 key belongs to a resource reachable from the original object
// Include indirect links and cycles such as attendee → order → attendee
const related = {
    event: ["event"],
    ticket_class: ["ticket_class", "event"],
    attendee: ["attendee", "order", "event"],
    order: ["order", "attendee", "event"],
    discount: ["discount", "event"],
    seatmap: ["seatmap", "event"],
    inventory_tier: ["inventory_tier"],
} as const satisfies Record<ExpansionResource, readonly ExpansionResource[]>;
type ExpansionMap<K extends ExpansionResource> = {
    [R in K | (typeof related)[K][number]]?: Field<R> | readonly Field<R>[];
};
export type Expand<K extends ExpansionResource> = Fields<K> | ExpansionMap<K>;
type Values<E> = E extends readonly (infer V)[] ? V : E;
type Root<E> = E extends `${infer Head}.${string}` ? Head : E;

/** Preserve nullable and optional relationships even when explicitly requested. */
export type Expanded<T, K extends ExpansionResource, E> = E extends undefined
    ? T
    : Omit<
          T,
          Exclude<Field<K>, Root<Values<E extends ExpansionMap<K> ? E[K] : E>>>
      >;

export type Controls = Pick<RequestOptions, "signal" | "headers" | "timeoutMs">;
export type ReadOptions<K extends ExpansionResource> = Controls & {
    expand?: Expand<K>;
};

/**
 * Validate expansions against the relationships reachable from this endpoint.
 *
 * @param resource - Root resource, or undefined for routes without expansions.
 * @param expand - Dotted paths from the root or fields grouped by resource.
 *
 * @throws {EventbriteError} If a group, field or path is unsupported.
 */
export const validateExpand = (
    resource: ExpansionResource | undefined,
    expand: RequestOptions["expand"],
): void => {
    if (expand === undefined) return;
    if (!resource || !expand) throw new EventbriteError("INVALID_EXPANSION");

    // A v1 path starts at the requested resource and can follow several relationships
    if (typeof expand === "string" || Array.isArray(expand)) {
        validateFields(resource, expand, MAX_EXPANSION_DEPTH);
        return;
    }

    // In v2 the group identifies the resource, so each selection is a single field
    const groups = Object.entries(expand);
    if (!groups.length) throw new EventbriteError("INVALID_EXPANSION");

    for (const [name, values] of groups) {
        const target = related[resource].find(
            (candidate: ExpansionResource) => candidate === name,
        );
        if (!target) throw new EventbriteError("INVALID_EXPANSION");
        validateFields(target, values, 1);
    }
};

/** Check each segment against its owning resource. Only linked fields can have children. */
const validateFields = (
    resource: ExpansionResource,
    values: unknown,
    maxDepth: number,
): void => {
    const selections = typeof values === "string" ? [values] : values;
    if (!Array.isArray(selections) || !selections.length)
        throw new EventbriteError("INVALID_EXPANSION");

    for (const selection of selections) {
        if (typeof selection !== "string")
            throw new EventbriteError("INVALID_EXPANSION");
        const path = selection.split(".");
        if (path.length > maxDepth)
            throw new EventbriteError("INVALID_EXPANSION");

        // Resolve relationships from the SDK's map before accepting the next segment
        let current: ExpansionResource | undefined = resource;
        for (const part of path) {
            if (!current) throw new EventbriteError("INVALID_EXPANSION");
            const allowed: readonly string[] = fields[current];
            if (!allowed.includes(part))
                throw new EventbriteError("INVALID_EXPANSION");

            const next: Partial<Record<string, ExpansionResource>> =
                links[current];
            current = next[part];
        }
    }
};
