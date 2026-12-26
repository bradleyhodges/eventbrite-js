import {
    CollectionService,
    type Exclusive,
    filters,
    type ListEndpoint,
    ResourceApi,
} from "./baseApi";
import type { Event } from "./events";
import type { Controls, Expand, Expanded, ReadOptions } from "./expansions";
import type { Image } from "./media";
import type { PageOptions } from "./pagination";
import { path } from "./request";
import {
    type EventbritePageResult,
    type EventbriteResult,
    toResult,
} from "./result";
import type {
    Deleted,
    Html,
    Money,
    NullableText,
    Resource,
    Strings,
} from "./types";

export interface TicketInput {
    name?: string;
    image_id?: string | null;
    description?: string;
    /** Currency and minor units, for example AUD,2500. */
    cost?: string;
    sorting?: number;
    capacity?: number | null;
    quantity_total?: number;
    donation?: boolean;
    free?: boolean;
    include_fee?: boolean;
    split_fee?: boolean;
    hide_description?: boolean;
    hide_sale_dates?: boolean;
    sales_channels?: string[];
    sales_start?: string | null;
    sales_end?: string | null;
    sales_end_relative?: {
        relative_to_event: "start_time" | "end_time";
        offset: number;
    };
    sales_start_after?: string | null;
    minimum_quantity?: number;
    maximum_quantity?: number;
    auto_hide?: boolean;
    auto_hide_before?: string;
    auto_hide_after?: string;
    has_pdf_ticket?: boolean;
    hidden?: boolean;
    order_confirmation_message?: string;
    delivery_methods?: Strings;
    inventory_tier_id?: string;
    ticket_classes?: TicketInput[];
}

export interface TicketClass extends Resource {
    name: string | null;
    event_id?: string;
    event?: Event;
    image?: Image | null;
    display_name?: string | null;
    category?: string;
    image_id?: string | null;
    description?: string | null;
    cost?: Money | null;
    fee?: Money | null;
    tax?: Money | null;
    actual_cost?: Money | null;
    actual_fee?: Money | null;
    sorting?: number | null;
    capacity?: number | null;
    quantity_total?: number | null;
    quantity_sold?: number | null;
    quantity_pending?: number;
    waitlist_held?: number;
    sales_end_relative?: TicketInput["sales_end_relative"] | null;
    donation?: boolean | null;
    free?: boolean | null;
    include_fee?: boolean | null;
    split_fee?: boolean | null;
    hide_description?: boolean | null;
    hide_sale_dates?: boolean | null;
    sales_channels?: string[] | null;
    sales_start?: string | null;
    sales_end?: string | null;
    sales_start_after?: string | null;
    minimum_quantity?: number | null;
    maximum_quantity?: number | null;
    maximum_quantity_per_order?: number;
    maximum_quantity_per_order_without_pending?: number;
    auto_hide?: boolean | null;
    auto_hide_before?: string | null;
    auto_hide_after?: string | null;
    has_pdf_ticket?: boolean | null;
    hidden?: boolean | null;
    hidden_currently?: boolean;
    early_access_purchase_windows?: boolean;
    ticket_parent_id?: string | null;
    payment_constraints?: unknown[];
    order_confirmation_message?: string | null;
    delivery_methods?: string[] | null;
    inventory_tier_id?: string | null;
    secondary_assignment_enabled?: boolean;
    on_sale_status?: string;
    variant_id?: string | null;
    variant_input_type?: string;
    variants?: TicketVariant[];
}

export interface TicketVariant extends Partial<Resource> {
    include_fee?: boolean;
    currency?: string;
    fee_components?: unknown[];
    shipping_components?: unknown[];
    tax_components?: unknown[];
    ticket_options_range?: unknown[];
    checkout_group_id?: string;
    payment_constraints?: unknown[];
    hide_sale_dates?: boolean;
    is_bogo_ticket?: boolean;
    early_access_purchase_windows?: boolean;
    ticket_requirement_mode?: string | null;
    name: string | null;
    category?: string;
    display_name?: string;
    description?: string | null;
    primary?: boolean;
    code?: string | null;
    free?: boolean;
    cost?: Money | null;
    total_cost?: Money | null;
    fee?: Money | null;
    tax?: Money | null;
    tax_and_fee?: Money | null;
    original_cost?: Money | null;
    original_total_cost?: Money | null;
    original_fee?: Money | null;
    original_tax?: Money | null;
    on_sale_status?: string;
    amount_off?: Money | null;
    percent_off?: string | null;
    color?: string | null;
    image_id?: string | null;
}

type PointOfSale = "online" | "at_the_door";
type TicketScope = PageOptions &
    ReadOptions<"ticket_class"> & {
        event: string;
        pos?: PointOfSale;
    };
type SaleFilters = { code?: string; hold_id?: string };
export type TicketsForSaleOptions = TicketScope & SaleFilters;
export type ListTicketClassesOptions = TicketScope &
    Exclusive<
        | { forSale?: false; category?: Strings; include_holds?: boolean }
        | ({ forSale: true } & SaleFilters)
    >;

/** Distinguish organiser inventory from the ticket classes currently available to buyers. */
export class TicketClassesApi extends CollectionService<
    TicketClass,
    ListTicketClassesOptions
> {
    /** Keep promo codes on the buyer route and private hold filters on the organiser route. */
    protected endpoint(options: ListTicketClassesOptions): ListEndpoint {
        const scope = ["event", "forSale"];
        if (options.forSale)
            return {
                path: path`/events/${options.event}/ticket_classes/for_sale/`,
                key: "ticket_classes",
                params: filters(options, scope, ["pos", "code", "hold_id"]),
                kind: "ticket_class",
            };
        return {
            path: path`/events/${options.event}/ticket_classes/`,
            key: "ticket_classes",
            params: filters(options, scope, [
                "pos",
                "category",
                "include_holds",
            ]),
            kind: "ticket_class",
        };
    }

    /** Inspect sale conditions, with optional event and image expansions. */
    get<const E extends Expand<"ticket_class"> | undefined = undefined>(
        options: Controls & { event: string; ticketClass: string; expand?: E },
    ): Promise<EventbriteResult<Expanded<TicketClass, "ticket_class", E>>> {
        return toResult(() =>
            this.api.get<Expanded<TicketClass, "ticket_class", E>>(
                path`/events/${options.event}/ticket_classes/${options.ticketClass}/`,
                options,
                undefined,
                "ticket_class",
            ),
        );
    }

    /**
     * Read tickets available to a buyer. For automatic pagination use
     * `ticketClasses.iterate({ event, forSale: true })`.
     *
     * @param options - Event ID and optional point of sale, access code or hold.
     *
     * @returns One page of available tickets or a service error.
     */
    forSale(
        options: TicketsForSaleOptions,
    ): Promise<EventbritePageResult<TicketClass>> {
        return this.list({ ...options, forSale: true });
    }

    /**
     * Add a ticket type to an event.
     *
     * @param options - Event ID and sale terms. Express `cost` as currency
     *     and minor units.
     *
     * @returns The saved class with its assigned ID, or a service error.
     *
     * @example
     * const ticket = await client.ticketClasses.create({
     *     event,
     *     input: { name: "Admission", quantity_total: 100, cost: "AUD,2500" },
     * });
     */
    create(
        options: Controls & { event: string; input: TicketInput },
    ): Promise<EventbriteResult<TicketClass>> {
        return toResult(() =>
            this.api.post<TicketClass>(
                path`/events/${options.event}/ticket_classes/`,
                { ticket_class: options.input },
                options,
            ),
        );
    }

    /** Change selected prices, sale dates or availability on an existing class. */
    update(
        options: Controls & {
            event: string;
            ticketClass: string;
            input: TicketInput;
        },
    ): Promise<EventbriteResult<TicketClass>> {
        return toResult(() =>
            this.api.post<TicketClass>(
                path`/events/${options.event}/ticket_classes/${options.ticketClass}/`,
                { ticket_class: options.input },
                options,
            ),
        );
    }
}

type GroupStatus = "transfer" | "live" | "deleted" | "archived";
export interface TicketGroupInput {
    name?: string;
    status?: GroupStatus;
    event_ticket_ids?: Record<string, string[]>;
}

export interface TicketGroup extends Resource {
    name: string;
    status: GroupStatus;
    event_ticket_ids?: Record<string, string[]>;
    tickets?: TicketClass[];
}

export type ListTicketGroupsOptions = PageOptions & {
    organization: string;
    status?: GroupStatus | "all";
};

export class TicketGroupsApi extends CollectionService<
    TicketGroup,
    ListTicketGroupsOptions
> {
    /** Find groups in one organisation, optionally filtering by status. */
    protected endpoint(options: ListTicketGroupsOptions): ListEndpoint {
        return {
            path: path`/organizations/${options.organization}/ticket_groups/`,
            key: "ticket_groups",
            params: filters(options, ["organization"], ["status"]),
        };
    }

    /** Inspect a group and any ticket mappings across its events. */
    get(
        options: Controls & { ticketGroup: string },
    ): Promise<EventbriteResult<TicketGroup>> {
        return toResult(() =>
            this.api.get<TicketGroup>(
                path`/ticket_groups/${options.ticketGroup}/`,
                options,
            ),
        );
    }

    /** Group tickets across events with `event_ticket_ids` keyed by event ID. */
    create(
        options: Controls & { organization: string; input: TicketGroupInput },
    ): Promise<EventbriteResult<TicketGroup>> {
        return toResult(() =>
            this.api.post<TicketGroup>(
                path`/organizations/${options.organization}/ticket_groups/`,
                { ticket_group: options.input },
                options,
            ),
        );
    }

    /** Change a group's details or its ticket assignments. */
    update(
        options: Controls & { ticketGroup: string; input: TicketGroupInput },
    ): Promise<EventbriteResult<TicketGroup>> {
        return toResult(() =>
            this.api.post<TicketGroup>(
                path`/ticket_groups/${options.ticketGroup}/`,
                { ticket_group: options.input },
                options,
            ),
        );
    }

    /**
     * Replace all group memberships for a single ticket class.
     *
     * @param options - Organisation, event, ticket class and the complete set
     *     of group IDs to keep. An empty array removes every membership.
     *
     * @returns A result with null data. Check `error` to detect failure.
     *
     * @example
     * const { error } = await client.ticketGroups.setForTicketClass({
     *     organization, event, ticketClass,
     *     input: { ticket_group_ids: [groupId] },
     * });
     */
    setForTicketClass(
        options: Controls & {
            organization: string;
            event: string;
            ticketClass: string;
            input: { ticket_group_ids: readonly string[] };
        },
    ): Promise<EventbriteResult<null>> {
        return toResult(() =>
            this.api.submit(
                path`/organizations/${options.organization}/events/${options.event}/ticket_classes/${options.ticketClass}/ticket_groups/`,
                options.input,
                options,
            ),
        );
    }

    /** Remove an organisation's ticket group. */
    delete(
        options: Controls & { ticketGroup: string },
    ): Promise<EventbriteResult<Deleted>> {
        return toResult(() =>
            this.api.remove(
                path`/ticket_groups/${options.ticketGroup}/`,
                options,
            ),
        );
    }
}

export interface TicketBuyerInput {
    confirmation_message?: Html;
    instructions?: Html;
    refund_request_enabled?: boolean;
    redirect_url?: string | null;
    sales_ended_message?: Html;
    allow_attendee_update?: boolean;
    survey_name?: string;
    survey_info?: Html;
    survey_time_limit?: number;
    survey_respondent?: ("ticket_buyer" | "attendee")[];
    survey_ticket_classes?: string[];
}

export interface TicketBuyerSettings {
    resource_uri?: string;
    collect_questions_after_payment?: boolean;
    event_id: string;
    confirmation_message?: NullableText;
    instructions?: NullableText;
    refund_request_enabled?: boolean;
    redirect_url?: string | null;
    sales_ended_message?: NullableText;
    allow_attendee_update?: boolean;
    survey_name?: string;
    survey_info?: NullableText;
    survey_time_limit?: number;
    survey_respondent?: string | string[];
    survey_ticket_classes?: string[];
}

export class TicketBuyerSettingsApi extends ResourceApi {
    /** Inspect buyer confirmation, survey and refund settings. */
    get(
        options: Controls & { event: string },
    ): Promise<EventbriteResult<TicketBuyerSettings>> {
        return toResult(() =>
            this.api.get<TicketBuyerSettings>(
                path`/events/${options.event}/ticket_buyer_settings/`,
                options,
            ),
        );
    }

    /** Configure checkout rules. A `redirect_url` overrides the confirmation message. */
    update(
        options: Controls & { event: string; input: TicketBuyerInput },
    ): Promise<EventbriteResult<TicketBuyerSettings>> {
        return toResult(() =>
            this.api.post<TicketBuyerSettings>(
                path`/events/${options.event}/ticket_buyer_settings/`,
                { ticket_buyer_settings: options.input },
                options,
            ),
        );
    }
}
