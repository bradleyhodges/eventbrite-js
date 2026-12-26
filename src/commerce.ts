import { ResourceApi } from "./baseApi";
import { path } from "./request";
import type {
    ListOptions,
    Money,
    Page,
    RequestOptions,
    Resource,
    Strings,
} from "./types";

type DiscountType = "coded" | "access" | "public" | "hold";
export interface DiscountInput {
    type: DiscountType;
    code?: string;
    amount_off?: string;
    percent_off?: string;
    event_id?: string;
    ticket_class_ids?: string[];
    quantity_available?: number;
    start_date?: string;
    start_date_relative?: number;
    end_date?: string;
    end_date_relative?: number;
    ticket_group_id?: string;
    hold_ids?: string[];
}

export interface Discount extends Resource {
    type: DiscountType;
    code?: string;
    amountOff?: string | null;
    percentOff?: string | null;
    eventId?: string;
    ticketClassIds?: string[];
    quantityAvailable?: number;
    quantitySold?: number;
    startDate?: string;
    startDateRelative?: number;
    endDate?: string;
    endDateRelative?: number;
    ticketGroupId?: string;
    holdIds?: string[] | null;
}

export type DiscountFilters = {
    code_filter?: string;
    code?: string;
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
} & ({ scope: "event"; event_id: string } | { scope: "multi_events" | "user" });

export class DiscountsApi extends ResourceApi {
    /**
     * Inspect a promotion's value, validity and usage.
     *
     * @param id - The discount ID.
     * @param options - Expansions and request controls.
     *
     * @returns The discount with any associated event or ticket restrictions.
     */
    get(id: string, options?: RequestOptions): Promise<Discount> {
        return this.api.get(path`/discounts/${id}/`, options);
    }

    /**
     * Find promotions at the event, multi-event or user level.
     *
     * @param organizationId - The organisation offering the discount.
     * @param filters - The required scope and optional filters. Event scope
     *     requires `event_id`.
     * @param options - Page selection, expansions and request controls.
     *
     * @returns One page of discounts within the selected scope.
     *
     * @example
     * const page = await client.discounts.listByOrganization(organizationId, {
     *     scope: "event",
     *     event_id: eventId,
     * });
     */
    listByOrganization(
        organizationId: string,
        filters: DiscountFilters,
        options?: ListOptions,
    ): Promise<Page<"discounts", Discount>> {
        return this.api.list(
            path`/organizations/${organizationId}/discounts/`,
            "discounts",
            { ...options, query: { ...options?.query, ...filters } },
        );
    }

    /**
     * Define a price reduction or access code for eligible tickets.
     *
     * @param organizationId - The organisation offering the discount.
     * @param discount - Discount type, value and any ticket or event
     *     restrictions.
     * @param options - Expansions and request controls.
     *
     * @returns The saved promotion and its ID.
     */
    create(
        organizationId: string,
        discount: DiscountInput,
        options?: RequestOptions,
    ): Promise<Discount> {
        return this.api.post(
            path`/organizations/${organizationId}/discounts/`,
            { discount },
            options,
        );
    }

    /**
     * Change the terms of an existing promotion.
     *
     * @param id - The discount ID.
     * @param discount - Fields to change, using API keys such as
     *     `quantity_available`.
     * @param options - Expansions and request controls.
     *
     * @returns The revised discount and any reported usage counts.
     */
    update(
        id: string,
        discount: Partial<DiscountInput>,
        options?: RequestOptions,
    ): Promise<Discount> {
        return this.api.post(path`/discounts/${id}/`, { discount }, options);
    }

    /**
     * Remove an unused promotion.
     *
     * @param id - The discount ID.
     * @param options - Expansions and request controls.
     *
     * @returns The discount record returned on deletion.
     *
     * @throws {EventbriteError} If the discount has already been used.
     */
    delete(id: string, options?: RequestOptions): Promise<Discount> {
        return this.api.remove(path`/discounts/${id}/`, options);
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
    organizerShare: Money;
    totalFees: Money;
    totalTaxes: Money;
    totalPrice: Money;
}

export type FeeFilters = {
    country: string;
    currency: string;
    plan?: string;
    payment_type?: string;
    channel?: string;
    item_type?: string;
};

export interface FeeRate {
    fixed?: Money;
    maximum?: Money | null;
    minimum?: Money | null;
    country: string;
    currency: string;
    feeName: string;
    plan?: string;
    paymentType?: string;
    channel?: string;
    itemType?: string;
    percent: string;
}

export class PricingApi extends ResourceApi {
    /**
     * Estimate the fees and taxes for one item before a sale.
     *
     * @param item - Base price in minor units, country and scope for the
     *     calculation.
     * @param options - Expansions and request controls.
     *
     * @returns The buyer total, fees, taxes and organiser share under
     *     `itemPricing`.
     *
     * @example
     * const { itemPricing } = await client.pricing.calculate({
     *     base_price: "AUD,2500",
     *     country: "AU",
     *     scope: { type: "event", identifier: eventId },
     * });
     */
    calculate(
        item: PriceInput,
        options?: RequestOptions,
    ): Promise<{ itemPricing: ItemPricing }> {
        return this.api.post(
            "/pricing/calculate_price_for_item/",
            item,
            options,
        );
    }

    /**
     * Look up applicable fees for a market and currency.
     *
     * @param filters - Country and currency codes, optionally refined by plan or
     *     channel.
     * @param options - Page selection, expansions and request controls.
     *
     * @returns One page of fee rates with any fixed and percentage components.
     */
    feeRates(
        filters: FeeFilters,
        options?: ListOptions,
    ): Promise<Page<"feeRates", FeeRate>> {
        return this.api.list("/pricing/fee_rates/", "feeRates", {
            ...options,
            query: { ...options?.query, ...filters },
        });
    }
}

export interface Balance {
    currency: string;
    eventId: string;
    latestOrderId?: string;
    latestTimestamp?: string;
    organizationId: string;
    value: number;
}

export class BalanceApi extends ResourceApi {
    /**
     * Read an event's balance within its owning organisation.
     *
     * @param organizationId - The organisation responsible for the event.
     * @param eventId - The event whose balance to inspect.
     * @param options - Expansions and request controls.
     *
     * @returns The amount, currency and any latest order details under `balance`.
     */
    get(
        organizationId: string,
        eventId: string,
        options?: RequestOptions,
    ): Promise<{ balance: Balance }> {
        return this.api.get(
            path`/balance/${organizationId}/events/${eventId}/`,
            options,
        );
    }
}

/**
 * Use `event_ids` to select events. Encode any additional ticket or currency
 * restrictions in `filter_by` as a JSON string.
 */
export type ReportFilters = {
    event_ids: Strings;
    event_status?: "all" | "live" | "ended";
    start_date?: string;
    end_date?: string;
    filter_by?: string;
    group_by?: string;
    period?: number;
    date_facet?: string;
    timezone?: string;
};

export interface Report<Totals> {
    timezone: string;
    eventIds: string[];
    data: {
        date: string;
        dateLocalized: string;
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
    numAttendees: number;
    numOrders: number;
}

export class ReportsApi extends ResourceApi {
    /**
     * Aggregate ticket revenue and fees across selected events.
     *
     * @param filters - Event IDs, date window, grouping and reporting time zone.
     * @param options - Expansions and request controls.
     *
     * @returns Dated totals with quantity, currency, gross and net sales.
     *
     * @example
     * const report = await client.reports.sales({
     *     event_ids: [eventId],
     *     filter_by: JSON.stringify({ currencies: ["AUD"] }),
     * });
     */
    sales(
        filters: ReportFilters,
        options?: RequestOptions,
    ): Promise<Report<SalesTotals>> {
        return this.api.get("/reports/sales/", {
            ...options,
            query: { ...options?.query, ...filters },
        });
    }

    /**
     * Compare registrations with orders across selected events.
     *
     * @param filters - Event IDs and optional date, grouping and time zone
     *     filters.
     * @param options - Expansions and request controls.
     *
     * @returns Dated totals with separate counts for attendees and orders.
     */
    attendees(
        filters: ReportFilters,
        options?: RequestOptions,
    ): Promise<Report<AttendeeTotals>> {
        return this.api.get("/reports/attendees/", {
            ...options,
            query: { ...options?.query, ...filters },
        });
    }
}
