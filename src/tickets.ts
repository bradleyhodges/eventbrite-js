import { ResourceApi } from "./baseApi";
import { path } from "./request";
import type {
    Deleted,
    Html,
    ListOptions,
    Money,
    Page,
    RequestOptions,
    Resource,
    Strings,
    Text,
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
    name: string;
    eventId?: string;
    displayName?: string;
    category?: string;
    imageId?: string | null;
    description?: string | null;
    cost?: Money | null;
    fee?: Money;
    tax?: Money;
    actualCost?: Money;
    actualFee?: Money;
    sorting?: number;
    capacity?: number | null;
    quantityTotal?: number;
    quantitySold?: number | null;
    donation?: boolean;
    free?: boolean;
    includeFee?: boolean;
    splitFee?: boolean;
    hideDescription?: boolean;
    hideSaleDates?: boolean;
    salesChannels?: string[];
    salesStart?: string | null;
    salesEnd?: string | null;
    salesStartAfter?: string | null;
    minimumQuantity?: number;
    maximumQuantity?: number;
    maximumQuantityPerOrder?: number;
    maximumQuantityPerOrderWithoutPending?: number;
    autoHide?: boolean;
    autoHideBefore?: string;
    autoHideAfter?: string;
    hasPdfTicket?: boolean;
    hidden?: boolean;
    orderConfirmationMessage?: string;
    deliveryMethods?: string[];
    inventoryTierId?: string;
    secondaryAssignmentEnabled?: boolean;
    onSaleStatus?: string;
    variantId?: string | null;
    variantInputType?: string;
    variants?: TicketVariant[];
}

export interface TicketVariant extends Resource {
    name: string;
    category?: string;
    displayName?: string;
    description?: string;
    primary?: boolean;
    code?: string;
    free?: boolean;
    cost?: Money;
    totalCost?: Money;
    fee?: Money;
    tax?: Money;
    taxAndFee?: Money;
    originalCost?: Money;
    originalTotalCost?: Money;
    originalFee?: Money;
    originalTax?: Money;
    onSaleStatus?: string;
    amountOff?: Money;
    percentOff?: string;
    color?: string;
    imageId?: string | null;
}

type PointOfSale = "online" | "at_the_door";
type Tickets = Page<"ticketClasses", TicketClass>;

/** Distinguish organizer inventory from the ticket classes currently available to buyers. */
export class TicketClassesApi extends ResourceApi {
    /**
     * Inspect the price, quantities and sale conditions for a ticket type.
     *
     * @param eventId - The event offering the tickets.
     * @param id - The ticket class ID within the event.
     * @param options - Expansions and request controls.
     *
     * @returns The configured class with any available variants.
     */
    get(
        eventId: string,
        id: string,
        options?: RequestOptions,
    ): Promise<TicketClass> {
        return this.api.get(
            path`/events/${eventId}/ticket_classes/${id}/`,
            options,
        );
    }

    /**
     * Inspect ticket classes configured by the organiser.
     *
     * @param eventId - The event offering the tickets.
     * @param options - Filter by point of sale or category and optionally include
     *     holds.
     *
     * @returns One page of classes, which can include tickets unavailable for
     *     sale.
     */
    listByEvent(
        eventId: string,
        options?: ListOptions<{
            pos?: PointOfSale;
            category?: Strings;
            include_holds?: boolean;
        }>,
    ): Promise<Tickets> {
        return this.api.list(
            path`/events/${eventId}/ticket_classes/`,
            "ticketClasses",
            options,
        );
    }

    /**
     * Find the ticket classes available to a buyer.
     *
     * @param eventId - The event offering the tickets.
     * @param options - Select a point of sale, access code or inventory hold.
     *
     * @returns One page of classes for the supplied buying conditions.
     */
    forSale(
        eventId: string,
        options?: ListOptions<{
            pos?: PointOfSale;
            code?: string;
            hold_id?: string;
        }>,
    ): Promise<Tickets> {
        return this.api.list(
            path`/events/${eventId}/ticket_classes/for_sale/`,
            "ticketClasses",
            options,
        );
    }

    /**
     * Add a ticket type to an event.
     *
     * @param eventId - The event offering the tickets.
     * @param ticket - Sale terms and price. Express `cost` as currency and minor
     *     units.
     * @param options - Expansions and request controls.
     *
     * @returns The new class with the ID used for later price and inventory
     *     changes.
     *
     * @example
     * const ticket = await client.ticketClasses.create(eventId, {
     *     name: "Admission",
     *     quantity_total: 100,
     *     cost: "AUD,2500",
     * });
     */
    create(
        eventId: string,
        ticket: TicketInput,
        options?: RequestOptions,
    ): Promise<TicketClass> {
        return this.api.post(
            path`/events/${eventId}/ticket_classes/`,
            { ticket_class: ticket },
            options,
        );
    }

    /**
     * Change pricing, sale dates or availability for an existing ticket type.
     *
     * @param eventId - The event offering the tickets.
     * @param id - The ticket class ID within the event.
     * @param ticket - Fields to change, using API keys such as `quantity_total`.
     * @param options - Expansions and request controls.
     *
     * @returns The class with the updated sale terms.
     */
    update(
        eventId: string,
        id: string,
        ticket: TicketInput,
        options?: RequestOptions,
    ): Promise<TicketClass> {
        return this.api.post(
            path`/events/${eventId}/ticket_classes/${id}/`,
            { ticket_class: ticket },
            options,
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
    eventTicketIds?: Record<string, string[]>;
    tickets?: TicketClass[];
}

export class TicketGroupsApi extends ResourceApi {
    /**
     * Inspect a group that can span tickets from several events.
     *
     * @param id - The ticket group ID.
     * @param options - Expansions and request controls.
     *
     * @returns The group and any included ticket mappings.
     */
    get(id: string, options?: RequestOptions): Promise<TicketGroup> {
        return this.api.get(path`/ticket_groups/${id}/`, options);
    }

    /**
     * Find ticket groups managed by an organisation.
     *
     * @param organizationId - The organisation that manages the groups.
     * @param options - Group status filter, page selection and request controls.
     *
     * @returns One page of matching groups.
     */
    listByOrganization(
        organizationId: string,
        options?: ListOptions<{ status?: GroupStatus }>,
    ): Promise<Page<"ticketGroups", TicketGroup>> {
        return this.api.list(
            path`/organizations/${organizationId}/ticket_groups/`,
            "ticketGroups",
            options,
        );
    }

    /**
     * Group ticket classes across events in the same organisation.
     *
     * @param organizationId - The organisation that will own the group.
     * @param group - Group details with `event_ticket_ids` keyed by event ID.
     * @param options - Expansions and request controls.
     *
     * @returns The saved group with its new ID.
     */
    create(
        organizationId: string,
        group: TicketGroupInput,
        options?: RequestOptions,
    ): Promise<TicketGroup> {
        return this.api.post(
            path`/organizations/${organizationId}/ticket_groups/`,
            { ticket_group: group },
            options,
        );
    }

    /**
     * Edit a group's details or the tickets assigned to it.
     *
     * @param id - The ticket group ID.
     * @param group - Fields to change, with ticket class IDs grouped by event.
     * @param options - Expansions and request controls.
     *
     * @returns The saved group and any returned ticket mappings.
     */
    update(
        id: string,
        group: TicketGroupInput,
        options?: RequestOptions,
    ): Promise<TicketGroup> {
        return this.api.post(
            path`/ticket_groups/${id}/`,
            { ticket_group: group },
            options,
        );
    }

    /**
     * Replace all group memberships for a single ticket class.
     *
     * @param organizationId - The organisation that manages the groups.
     * @param eventId - The event offering the tickets.
     * @param ticketClassId - The class whose memberships to replace.
     * @param ids - The complete set of group IDs to keep. Pass `[]` to remove
     *     all.
     * @param options - Expansions and request controls.
     *
     * @returns A promise that resolves without a body once the change succeeds.
     *
     * @example
     * await client.ticketGroups.setForTicketClass(
     *     organizationId,
     *     eventId,
     *     ticketClassId,
     *     [groupId],
     * );
     */
    setForTicketClass(
        organizationId: string,
        eventId: string,
        ticketClassId: string,
        ids: readonly string[],
        options?: RequestOptions,
    ): Promise<void> {
        return this.api.submit(
            path`/organizations/${organizationId}/events/${eventId}/ticket_classes/${ticketClassId}/ticket_groups/`,
            { ticket_group_ids: ids },
            options,
        );
    }

    /**
     * Remove a ticket group from the organisation.
     *
     * @param id - The ticket group ID.
     * @param options - Expansions and request controls.
     *
     * @returns The deletion result reported by Eventbrite.
     */
    delete(id: string, options?: RequestOptions): Promise<Deleted> {
        return this.api.remove(path`/ticket_groups/${id}/`, options);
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
    eventId: string;
    confirmationMessage?: Text;
    instructions?: Text;
    refundRequestEnabled?: boolean;
    redirectUrl?: string | null;
    salesEndedMessage?: Text;
    allowAttendeeUpdate?: boolean;
    surveyName?: string;
    surveyInfo?: Text;
    surveyTimeLimit?: number;
    surveyRespondent?: string[];
    surveyTicketClasses?: string[];
}

export class TicketBuyerSettingsApi extends ResourceApi {
    /**
     * Inspect the messages and registration rules buyers see at checkout.
     *
     * @param eventId - The event offering the tickets.
     * @param options - Expansions and request controls.
     *
     * @returns The event's confirmation, survey and refund settings.
     */
    get(
        eventId: string,
        options?: RequestOptions,
    ): Promise<TicketBuyerSettings> {
        return this.api.get(
            path`/events/${eventId}/ticket_buyer_settings/`,
            options,
        );
    }

    /**
     * Configure checkout questions and post-purchase instructions.
     *
     * @param eventId - The event offering the tickets.
     * @param settings - Only the fields to change. A `redirect_url` overrides the
     *     confirmation message.
     * @param options - Expansions and request controls.
     *
     * @returns The saved buyer settings for this event.
     */
    update(
        eventId: string,
        settings: TicketBuyerInput,
        options?: RequestOptions,
    ): Promise<TicketBuyerSettings> {
        return this.api.post(
            path`/events/${eventId}/ticket_buyer_settings/`,
            { ticket_buyer_settings: settings },
            options,
        );
    }
}
