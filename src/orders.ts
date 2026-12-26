import type { Attendee } from "./attendees";
import { ResourceApi } from "./baseApi";
import type { Event, TimeFilter } from "./events";
import { path } from "./request";
import type { TicketBuyerSettings } from "./tickets";
import type {
    ListOptions,
    Money,
    Page,
    RequestOptions,
    Resource,
    Strings,
} from "./types";

export interface Costs {
    basePrice: Money;
    gross: Money;
    eventbriteFee: Money;
    paymentFee: Money;
    tax: Money;
    displayPrice?: Money;
    displayFee?: Money;
    displayTax?: Money;
    priceBeforeDiscount?: Money;
    discountAmount?: Money;
    discountType?: string;
}

export interface Order extends Resource {
    created: string;
    changed: string;
    name?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    costs?: Costs;
    eventId: string;
    event?: Event;
    attendees?: Attendee[];
    timeRemaining?: number | null;
    status: string;
    ticketBuyerSettings?: TicketBuyerSettings;
    surveyResponses?: Record<string, unknown>;
    contactListPreferences?: Record<string, unknown>;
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
    refundRetentionPolicy: "enable_retain_fee" | "no_retain_fee";
    retainReasons: RefundReason[];
    noRetainReasons: RefundReason[];
}

type OrderPage = Page<"orders", Order>;

/** Read orders and inspect retention policies before requesting a full refund. */
export class OrdersApi extends ResourceApi {
    /**
     * Retrieve a purchase and optionally its individual registrations.
     *
     * @param id - The order ID.
     * @param options - Expand `attendees` to load registrations with the order.
     *
     * @returns The order with the buyer details available to the caller.
     */
    get(id: string, options?: RequestOptions): Promise<Order> {
        return this.api.get(path`/orders/${id}/`, options);
    }

    /**
     * Read purchases across events managed by one organisation.
     *
     * @param organizationId - The organisation managing the events.
     * @param options - Status, buyer email, `changed_since` and page selection.
     *
     * @returns One page of orders, each with its source `eventId`.
     */
    listByOrganization(
        organizationId: string,
        options?: ListOptions<OrderFilters>,
    ): Promise<OrderPage> {
        return this.api.list(
            path`/organizations/${organizationId}/orders/`,
            "orders",
            options,
        );
    }

    /**
     * Read purchases for a single event, including orders under refund review.
     *
     * @param eventId - The event for which tickets were ordered.
     * @param options - Order filters, refund request statuses and page selection.
     *
     * @returns One page of matching orders.
     */
    listByEvent(
        eventId: string,
        options?: ListOptions<
            OrderFilters & {
                last_item_seen?: string;
                refund_request_statuses?: Strings;
            }
        >,
    ): Promise<OrderPage> {
        return this.api.list(
            path`/events/${eventId}/orders/`,
            "orders",
            options,
        );
    }

    /**
     * Find orders placed by a buyer using the current account's permissions.
     *
     * @param userId - The buyer's ID or `me` for the token owner.
     * @param options - Select a time period or changes since a given timestamp.
     *
     * @returns One page of purchases visible to the caller.
     */
    listByUser(
        userId: string,
        options?: ListOptions<{
            changed_since?: string;
            time_filter?: TimeFilter;
        }>,
    ): Promise<OrderPage> {
        return this.api.list(path`/users/${userId}/orders/`, "orders", options);
    }

    /**
     * Check which fees Eventbrite would retain for a proposed refund.
     *
     * @param id - The order ID.
     * @param options - Set `refund_reason_code` and `total_refund_amount` in
     *     `query` to evaluate a specific refund.
     *
     * @returns The applicable policy and the reasons for retaining or returning
     *     fees.
     */
    getRetentionPolicy(
        id: string,
        options?: RequestOptions<{
            refund_reason_code?: RefundReason;
            total_refund_amount?: string;
        }>,
    ): Promise<RefundPolicy> {
        return this.api.get(
            path`/orders/${id}/get_retention_policy_information/`,
            options,
        );
    }

    /**
     * Submit a full refund for an order once.
     *
     * @param id - The order ID.
     * @param refund - The reason and optional delivery, notification and
     *     retention choices.
     * @param options - Expansions and request controls.
     *
     * @returns A promise that resolves without a body when Eventbrite accepts the
     *     request.
     *
     * @throws {EventbriteError} If the request fails, including when the outcome
     *     is unknown.
     *
     * @remarks If the connection fails, check the order before submitting again.
     *     The SDK never retries a refund automatically.
     */
    refund(
        id: string,
        refund: RefundInput,
        options?: RequestOptions,
    ): Promise<void> {
        return this.api.submit(path`/orders/${id}/refunds/`, refund, options);
    }
}
