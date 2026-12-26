import {
    CollectionService,
    type Exclusive,
    filters,
    type ListEndpoint,
    ResourceApi,
} from "./baseApi";
import { EventbriteError } from "./errors";
import type { Event } from "./events";
import type { Controls, Expand, Expanded, ReadOptions } from "./expansions";
import type { PageOptions } from "./pagination";
import { path } from "./request";
import {
    type EventbritePageResult,
    type EventbriteResult,
    toResult,
} from "./result";
import type { TicketGroup } from "./tickets";
import type { Money, Query, Resource, Strings } from "./types";

type DiscountType = "coded" | "access" | "public" | "hold";
export interface DiscountInput {
    type: DiscountType;
    code?: string;
    amount_off?: string;
    percent_off?: string;
    event_id?: string;
    ticket_class_ids?: readonly string[];
    quantity_available?: number;
    start_date?: string | null;
    start_date_relative?: number | null;
    end_date?: string | null;
    end_date_relative?: number | null;
    ticket_group_id?: string;
    hold_ids?: readonly string[] | null;
}

export interface Discount extends Resource {
    type: DiscountType;
    discount_type?: DiscountType;
    buy_quantity?: number | null;
    pay_quantity?: number | null;
    status?: string | null;
    ticket_ids?: string[] | null;
    code?: string;
    amount_off?: string | null;
    percent_off?: string | null;
    event_id?: string | null;
    ticket_class_ids?: string[] | null;
    quantity_available?: number;
    quantity_sold?: number;
    start_date?: string | null;
    start_date_relative?: number | null;
    end_date?: string | null;
    end_date_relative?: number | null;
    ticket_group_id?: string | null;
    hold_ids?: string[] | null;
    event?: Event | null;
    ticket_group?: TicketGroup | null;
    reserved_seating?: Record<string, unknown> | null;
}

export type DiscountFilters = {
    type?: DiscountType;
    ticket_group_id?: string;
    order_by?:
        | "code_asc"
        | "code_desc"
        | "discount_type_asc"
        | "discount_type_desc"
        | "start_asc"
        | "start_desc";
    hold_ids?: Strings;
} & Exclusive<{ code?: string } | { code_filter?: string }> &
    Exclusive<
        | { scope: "event"; event_id: string }
        | { scope: "multi_events" | "user" }
    >;

export type DiscountListOptions = PageOptions &
    ReadOptions<"discount"> &
    DiscountFilters & { organization: string };

export class DiscountsApi extends CollectionService<
    Discount,
    DiscountListOptions
> {
    /**
     * Restrict the search to one organisation and the requested discount scope.
     *
     * @param options - Event scope requires an event ID. Exact and approximate
     *     code searches are mutually exclusive.
     *
     * @returns The scoped route, native filters and variable page size policy.
     */
    protected endpoint(options: DiscountListOptions): ListEndpoint {
        // Apply the same scope and search rules to untyped JavaScript calls
        const { scope, event_id, code, code_filter } = options;
        if (
            !["event", "multi_events", "user"].includes(scope) ||
            (scope === "event" ? !event_id?.trim() : event_id !== undefined) ||
            (code !== undefined && code_filter !== undefined)
        )
            throw new EventbriteError("INVALID_FILTER");

        return {
            path: path`/organizations/${options.organization}/discounts/`,
            key: "discounts",
            kind: "discount",
            size: "variable",
            params: filters(
                options,
                ["organization"],
                [
                    "scope",
                    "event_id",
                    "code_filter",
                    "code",
                    "type",
                    "ticket_group_id",
                    "order_by",
                    "hold_ids",
                ],
            ),
        };
    }

    /** Read a discount and any requested event, ticket group or seating information. */
    get<const E extends Expand<"discount"> | undefined = undefined>(
        options: Controls & { discount: string; expand?: E },
    ): Promise<EventbriteResult<Expanded<Discount, "discount", E>>> {
        return toResult(() =>
            this.api.get<Expanded<Discount, "discount", E>>(
                path`/discounts/${options.discount}/`,
                options,
                undefined,
                "discount",
            ),
        );
    }

    /** Define a price reduction or access code for eligible tickets. */
    create(
        options: Controls & { organization: string; input: DiscountInput },
    ): Promise<EventbriteResult<Discount>> {
        return toResult(() =>
            this.api.post<Discount>(
                path`/organizations/${options.organization}/discounts/`,
                { discount: options.input },
                options,
            ),
        );
    }

    /** Change only the supplied terms of an existing promotion. */
    update(
        options: Controls & { discount: string; input: Partial<DiscountInput> },
    ): Promise<EventbriteResult<Discount>> {
        return toResult(() =>
            this.api.post<Discount>(
                path`/discounts/${options.discount}/`,
                { discount: options.input },
                options,
            ),
        );
    }

    /** Remove an unused discount and return its identifier and deletion flag. */
    delete(
        options: Controls & { discount: string },
    ): Promise<EventbriteResult<{ discount_id: string; deleted: boolean }>> {
        return toResult(() =>
            this.api.remove<{ discount_id: string; deleted: boolean }>(
                path`/discounts/${options.discount}/`,
                options,
            ),
        );
    }
}

export interface PriceInput {
    base_price: string;
    country: string;
    scope: {
        type: "organization" | "event" | "ticket_class" | "assortment_plan";
        identifier: string;
    };
    absorb_fees?: boolean;
    absorb_taxes?: boolean;
    payment_type?: "eventbrite" | "authnet" | "paypal";
    channel?: "web" | "atd";
}

export interface ItemPricing {
    organizer_share: Money;
    total_fees: Money;
    total_taxes: Money;
    total_price: Money;
}

export type FeeFilters = {
    country: string;
    currency: string;
    plan?: "any" | "package1" | "package2";
    payment_type?:
        | "any"
        | "eventbrite"
        | "authnet"
        | "moneris"
        | "paypal"
        | "google"
        | "manual"
        | "free"
        | "offline"
        | "cash"
        | "check"
        | "invoice";
    channel?: "any" | "atd" | "web";
    item_type?: "any" | "ticket" | "product";
};

export interface FeeRate {
    fixed?: Money;
    maximum?: Money | null;
    minimum?: Money | null;
    country: string;
    currency: string;
    fee_name: string;
    plan?: string;
    payment_type?: string;
    channel?: string;
    item_type?: string;
    percent: string;
}

export type PricingListOptions = PageOptions & FeeFilters;

export class PricingApi extends CollectionService<FeeRate, PricingListOptions> {
    /** Keep the trailing slash used by the existing client on fee rate reads. */
    protected endpoint(options: PricingListOptions): ListEndpoint {
        if (!options.country?.trim() || !options.currency?.trim())
            throw new EventbriteError("INVALID_FILTER");

        return {
            path: "/pricing/fee_rates/",
            key: "fee_rates",
            params: filters(
                options,
                [],
                [
                    "country",
                    "currency",
                    "plan",
                    "payment_type",
                    "channel",
                    "item_type",
                ],
            ),
        };
    }

    /** Look up one page of fees. Use list, iterate or stream with the same filters. */
    feeRates(
        options: PricingListOptions,
    ): Promise<EventbritePageResult<FeeRate>> {
        return this.list(options);
    }

    /**
     * Estimate the fees and taxes for one item before a sale.
     *
     * @param options - Base price in minor units, country, scope and request controls.
     *
     * @returns The buyer total, fees, taxes and organiser share.
     *
     * @example
     * const { data, error } = await client.pricing.calculate({
     *     input: {
     *         base_price: "AUD,2500",
     *         country: "AU",
     *         scope: { type: "event", identifier: eventId },
     *     },
     * });
     */
    calculate(
        options: Controls & { input: PriceInput },
    ): Promise<EventbriteResult<ItemPricing>> {
        return toResult(() =>
            this.api.post<ItemPricing>(
                "/pricing/calculate_price_for_item/",
                options.input,
                options,
            ),
        );
    }
}

export interface Balance {
    currency: string;
    event_id: string;
    latest_order_id?: string;
    latest_timestamp?: string;
    organization_id: string;
    value: number;
}

export class BalanceApi extends ResourceApi {
    /**
     * Request the remaining balance. Eventbrite specifies a separate balance
     * host, an SOA token and event.billing.payouts_summary permission.
     */
    get(
        options: Controls & { organization: string; event: string },
    ): Promise<EventbriteResult<{ balance: Balance }>> {
        return toResult(() =>
            this.api.get<{ balance: Balance }>(
                path`/balance/${options.organization}/events/${options.event}/`,
                options,
            ),
        );
    }
}

/** Select events with `event_ids` and encode ticket or currency filters as JSON in `filter_by`. */
export type ReportFilters = {
    event_ids: Strings;
    event_status?: "all" | "live" | "ended";
    start_date?: string;
    end_date?: string;
    filter_by?: string;
    group_by?:
        | "payment_method"
        | "payment_method_application"
        | "ticket"
        | "ticket_application"
        | "currency"
        | "event_currency"
        | "reserved_section"
        | "event"
        | "event_ticket"
        | "event_application"
        | "country"
        | "city"
        | "state"
        | "source"
        | "zone"
        | "location"
        | "access_level"
        | "device_name"
        | "sales_channel_lvl_1"
        | "sales_channel_lvl_2"
        | "sales_channel_lvl_3"
        | "delivery_method";
    period?: number;
    date_facet?:
        | "fifteen"
        | "hour"
        | "day"
        | "event_day"
        | "week"
        | "month"
        | "year"
        | "none";
    timezone?: string;
};

/** Report returned by the legacy user-scoped endpoints. */
export interface Report<Totals> {
    timezone: string;
    event_ids: string[];
    data: {
        date: string;
        date_localized: string;
        topics?: unknown;
        totals: Totals;
    }[];
}

export interface SalesTotals {
    currency: string;
    gross: number;
    net: number;
    quantity: number;
    fees: number;
    royalty: number;
}

export interface AttendeeTotals {
    num_attendees: number;
    num_orders: number;
}

/** Totals on organisation sales reports use decimal strings in the reported currency. */
export interface OrganizationSalesTotals {
    currency: string;
    gross: string;
    net: string;
    fees: string;
    quantity: number;
}

/** A group such as an event, ticket type or currency, with its own aggregate fields. */
export type ReportTopic<Totals> = Totals & {
    id: number | string;
    name: string;
    geometry?: { type: string; coordinates: number[] };
};

/** Organisation reports include whole-period aggregates even when no rows match. */
export interface OrganizationReport<Totals> {
    timezone: string | null;
    event_ids: string[];
    /** Currency-grouped sales omit combined totals. Read topic_totals instead. */
    totals?: Totals;
    topic_totals: ReportTopic<Totals>[];
    data: {
        /** Eventbrite omits both timestamps when date_facet is "none". */
        date?: string;
        date_localized?: string;
        topics: ReportTopic<Totals>[];
        totals?: Totals;
    }[];
}

export type OrganizationReportOptions = Controls &
    ReportFilters & {
        organization: string;
    };
type LegacyReportOptions = Controls & ReportFilters & { organization?: never };
type ReportOptions = OrganizationReportOptions | LegacyReportOptions;

export class ReportsApi extends ResourceApi {
    /**
     * Aggregate sales for events owned by an organisation.
     *
     * @example
     * const report = await client.reports.sales({
     *     organization: organizationId,
     *     event_ids: [eventId],
     *     group_by: "currency",
     * });
     */
    sales(
        options: OrganizationReportOptions,
    ): Promise<EventbriteResult<OrganizationReport<OrganizationSalesTotals>>>;
    /**
     * Read a sales report using the legacy user endpoint.
     * @deprecated Pass organization to use the organisation report.
     */
    sales(
        options: LegacyReportOptions,
    ): Promise<EventbriteResult<Report<SalesTotals>>>;
    sales(
        options: ReportOptions,
    ): Promise<
        EventbriteResult<
            OrganizationReport<OrganizationSalesTotals> | Report<SalesTotals>
        >
    > {
        return toResult(() =>
            this.api.get(
                reportPath("sales", options),
                options,
                reportParams(options),
            ),
        );
    }

    /** Compare registrations and orders across an organisation's events. */
    attendees(
        options: OrganizationReportOptions,
    ): Promise<EventbriteResult<OrganizationReport<AttendeeTotals>>>;
    /**
     * Read an attendance report using the legacy user endpoint.
     * @deprecated Pass organization to use the organisation report.
     */
    attendees(
        options: LegacyReportOptions,
    ): Promise<EventbriteResult<Report<AttendeeTotals>>>;
    attendees(
        options: ReportOptions,
    ): Promise<
        EventbriteResult<
            OrganizationReport<AttendeeTotals> | Report<AttendeeTotals>
        >
    > {
        return toResult(() =>
            this.api.get(
                reportPath("attendees", options),
                options,
                reportParams(options),
            ),
        );
    }
}

/** Keep legacy calls explicit. A failed request must never switch account scope. */
const reportPath = (
    kind: "sales" | "attendees",
    { organization }: ReportOptions,
): string =>
    organization === undefined
        ? path`/reports/${kind}/`
        : path`/organizations/${organization}/reports/${kind}/`;

/** Require a concrete event selection and forward only the shared report filters. */
const reportParams = (options: ReportOptions): Query => {
    const ids =
        typeof options.event_ids === "string"
            ? [options.event_ids]
            : options.event_ids;
    if (
        !Array.isArray(ids) ||
        !ids.length ||
        ids.some((id: unknown) => typeof id !== "string" || !id.trim())
    )
        throw new EventbriteError("INVALID_FILTER");

    return filters(
        options,
        ["organization"],
        [
            "event_ids",
            "event_status",
            "start_date",
            "end_date",
            "filter_by",
            "group_by",
            "period",
            "date_facet",
            "timezone",
        ],
    );
};
