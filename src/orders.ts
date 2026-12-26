import type { Attendee } from "./attendees";
import {
    CollectionService,
    type Exclusive,
    filters,
    type ListEndpoint,
} from "./baseApi";
import type { Event, TimeFilter } from "./events";
import type { Controls, Expand, Expanded, ReadOptions } from "./expansions";
import type { PageOptions } from "./pagination";
import { path } from "./request";
import { type EventbriteResult, toResult } from "./result";
import type { TicketBuyerSettings } from "./tickets";
import type { ContactListPreferences, Money, Resource, Strings } from "./types";

export interface Costs {
    base_price: Money;
    gross: Money;
    eventbrite_fee: Money;
    payment_fee: Money;
    tax: Money;
    has_gts_tax?: boolean;
    fee_components?: unknown[];
    shipping_components?: unknown[];
    tax_components?: unknown[];
    display_price?: Money;
    display_fee?: Money;
    display_tax?: Money;
    price_before_discount?: Money;
    discount_amount?: Money;
    discount_type?: string;
}

export interface Order extends Resource {
    created: string;
    changed: string;
    name?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
    costs?: Costs;
    event_id: string;
    event?: Event | null;
    attendees?: Attendee[] | null;
    time_remaining?: number | null;
    status?: string;
    ticket_buyer_settings?: TicketBuyerSettings;
    merchandise?: unknown;
    concierge?: unknown;
    refund_requests?: Record<string, unknown>[] | null;
    answers?: Record<string, unknown>[] | null;
    survey?: Record<string, unknown> | null;
    survey_responses?: Record<string, unknown>;
    contact_list_preferences?: ContactListPreferences | null;
}

export type OrderFilters = {
    status?: "active" | "inactive" | "both" | "all_not_deleted";
    changed_since?: string;
    only_emails?: Strings;
    exclude_emails?: Strings;
};

export type RefundReason =
    | "duplicate_order"
    | "event_cancelled"
    | "event_not_as_described"
    | "dissatisfied_with_event"
    | "no_longer_able_to_attend"
    | "event_postponed"
    | "forgot_to_use_discount_or_promo_code"
    | "purchased_the_wrong_ticket"
    | "ticket_price_or_taxes_changed"
    | "other_reason_not_listed"
    | "refund_within_organizer_policy";

export interface RefundInput {
    reason: RefundReason;
    notes?: string;
    send_refund_email?: boolean;
    refund_request_id?: string;
    refund_method?: "original_payment" | "attendee_account_credit" | "donation";
    credit_expiration_period?: "never" | "1_year" | "2_years" | "3_years";
    /**
     * Choose who covers the fee when the policy permits retention. Omitting this
     * field refunds the fee.
     */
    refund_retention_policy_strategy_code?:
        | "retain_fee_to_attendee"
        | "retain_fee_to_event_creator";
}

export interface RefundPolicy {
    refund_retention_policy: "enable_retain_fee" | "no_retain_fee";
    retain_reasons: RefundReason[];
    no_retain_reasons: RefundReason[];
}

export type OrderListOptions = PageOptions &
    ReadOptions<"order"> &
    Exclusive<
        | ({ organization: string } & OrderFilters)
        | ({
              event: string;
              last_item_seen?: string;
              refund_request_statuses?: Strings;
          } & OrderFilters)
        | { user: string; changed_since?: string; time_filter?: TimeFilter }
    >;

const orderFilters = [
    "status",
    "changed_since",
    "only_emails",
    "exclude_emails",
];

export class OrdersApi extends CollectionService<Order, OrderListOptions> {
    /** Only event orders support filtering by refund request status. */
    protected endpoint(options: OrderListOptions): ListEndpoint {
        const base = { key: "orders", kind: "order" } as const;
        if (options.organization !== undefined)
            return {
                ...base,
                path: path`/organizations/${options.organization}/orders/`,
                params: filters(options, ["organization"], orderFilters),
            };
        if (options.user !== undefined)
            return {
                ...base,
                path: path`/users/${options.user}/orders/`,
                params: filters(
                    options,
                    ["user"],
                    ["changed_since", "time_filter"],
                ),
            };
        return {
            ...base,
            path: path`/events/${options.event}/orders/`,
            params: filters(
                options,
                ["event"],
                [...orderFilters, "last_item_seen", "refund_request_statuses"],
            ),
        };
    }

    /** Read an order and its requested relationships. */
    get<const E extends Expand<"order"> | undefined = undefined>(
        options: Controls & { order: string; expand?: E },
    ): Promise<EventbriteResult<Expanded<Order, "order", E>>> {
        return toResult(() =>
            this.api.get<Expanded<Order, "order", E>>(
                path`/orders/${options.order}/`,
                options,
                undefined,
                "order",
            ),
        );
    }

    /** Check which fees are retained for a potential refund. */
    getRetentionPolicy(
        options: Controls & {
            order: string;
            refund_reason_code?: RefundReason;
            total_refund_amount?: string;
        },
    ): Promise<EventbriteResult<RefundPolicy>> {
        return toResult(() =>
            this.api.get<RefundPolicy>(
                path`/orders/${options.order}/get_retention_policy_information/`,
                options,
                {
                    refund_reason_code: options.refund_reason_code,
                    total_refund_amount: options.total_refund_amount,
                },
            ),
        );
    }

    /** Submit one refund on an eligible account. Check error even when data is null. */
    refund(
        options: Controls & { order: string; input: RefundInput },
    ): Promise<EventbriteResult<null>> {
        return toResult(() => {
            // An untyped caller must never submit a refund without the required reason
            if (!options.input?.reason?.trim())
                throw new TypeError("A refund reason is required.");
            return this.api.submit(
                path`/orders/${options.order}/refunds/`,
                options.input,
                options,
            );
        });
    }
}
