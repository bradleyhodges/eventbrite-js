import { ResourceApi } from "./baseApi";
import type { Category, Format, Subcategory, Venue } from "./catalog";
import type { Image } from "./media";
import { path } from "./request";
import type { TicketClass } from "./tickets";
import type {
    Deleted,
    EventTime,
    Html,
    ListOptions,
    LocalTime,
    Money,
    Page,
    RequestOptions,
    Resource,
    Strings,
    Text,
} from "./types";

export type EventStatus =
    | "draft"
    | "live"
    | "started"
    | "ended"
    | "completed"
    | "canceled";
export type TimeFilter = "past" | "current_future" | "all";
type RangeFilter = {
    "start_date.range_start"?: string;
    "start_date.range_end"?: string;
};
type OrderBy = "start_asc" | "start_desc" | "created_asc" | "created_desc";
type StatusFilter = EventStatus | "all" | readonly EventStatus[];

export type EventFilters = {
    name_filter?: string;
    currency_filter?: string;
    order_by?: OrderBy | "name_asc" | "name_desc";
    series_filter?: Strings;
    show_series_parent?: boolean;
    status?: StatusFilter;
    event_group_id?: string;
    collection_id?: string;
    time_filter?: TimeFilter;
    venue_filter?: Strings;
    organizer_filter?: Strings;
    inventory_type_filter?: Strings;
    event_ids_to_exclude?: Strings;
    event_ids?: Strings;
    collection_ids_to_exclude?: Strings;
};

export interface EventInput {
    name: Html;
    summary?: string;
    /** @deprecated Use structured content for new descriptions. */
    description?: Html;
    start: EventTime;
    end: EventTime;
    currency: string;
    online_event?: boolean;
    hide_start_date?: boolean;
    hide_end_date?: boolean;
    organizer_id?: string;
    logo_id?: string | null;
    venue_id?: string | null;
    format_id?: string;
    category_id?: string;
    subcategory_id?: string;
    listed?: boolean;
    shareable?: boolean;
    invite_only?: boolean;
    show_remaining?: boolean;
    password?: string;
    capacity?: number;
    is_reserved_seating?: boolean;
    is_series?: boolean;
    show_pick_a_seat?: boolean;
    show_seatmap_thumbnail?: boolean;
    show_colors_in_seatmap_thumbnail?: boolean;
    source?: string;
    locale?: string;
}

export interface Organizer extends Resource {
    name: string;
    description?: Text;
    longDescription?: Text;
    logoId?: string | null;
    logo?: Image;
    url?: string;
    vanityUrl?: string | null;
    organizationId?: string;
    website?: string | null;
    disableMarketingOptIn?: boolean;
    numPastEvents?: number;
    numFutureEvents?: number;
    twitter?: string;
    facebook?: string;
}

/**
 * An event as returned by the resource methods. Related records such as `venue`
 * can be absent until expanded or null when unassigned.
 */
export interface Event extends Resource {
    name: Text;
    summary?: string | null;
    description?: Text | null;
    start: LocalTime;
    end: LocalTime;
    url: string;
    vanityUrl?: string | null;
    created: string;
    changed: string;
    published?: string | null;
    status: EventStatus;
    currency: string;
    onlineEvent: boolean;
    organizationId?: string;
    organizerId?: string;
    organizer?: Organizer | null;
    logoId?: string | null;
    logo?: Image | null;
    venueId?: string | null;
    venue?: Venue | null;
    formatId?: string | null;
    format?: Format | null;
    categoryId?: string | null;
    category?: Category | null;
    subcategoryId?: string | null;
    subcategory?: Subcategory | null;
    listed?: boolean;
    shareable?: boolean;
    inviteOnly?: boolean;
    showRemaining?: boolean;
    password?: string;
    capacity?: number | null;
    capacityIsCustom?: boolean;
    txTimeLimit?: string | number;
    bookmarkInfo?: { bookmarked: boolean };
    refundPolicy?: string;
    checkoutSettings?: {
        countryCode?: string;
        currencyCode?: string;
        checkoutMethod?: string;
        offlineSettings?: { paymentMethod: string; instructions?: string }[];
    };
    hideStartDate?: boolean;
    hideEndDate?: boolean;
    locale?: string;
    isLocked?: boolean;
    privacySetting?: string;
    isExternallyTicketed?: boolean;
    isSeries?: boolean;
    isSeriesParent?: boolean;
    seriesId?: string | null;
    isReservedSeating?: boolean;
    showPickASeat?: boolean;
    showSeatmapThumbnail?: boolean;
    showColorsInSeatmapThumbnail?: boolean;
    isFree?: boolean;
    source?: string;
    version?: string | null;
    inventoryType?: string;
    facebookEventId?: string | null;
    ticketClasses?: TicketClass[];
    ticketAvailability?: {
        hasAvailableTickets: boolean;
        minimumTicketPrice?: Money;
        maximumTicketPrice?: Money;
        availableMinimumTicketPrice?: Money | null;
        availableMaximumTicketPrice?: Money | null;
        isSoldOut: boolean;
        startSalesDate?: LocalTime;
        waitlistAvailable?: boolean;
    };
    eventSalesStatus?: {
        salesStatus: string;
        startSalesDate?: LocalTime;
        message?: string;
        messageType?: string;
        messageCode?: string;
    };
    musicProperties?: {
        ageRestriction?: string;
        presentedBy?: string;
        doorTime?: string;
    };
    externalTicketing?: {
        externalUrl: string;
        ticketingProviderName: string;
        isFree: boolean;
        minimumTicketPrice?: Money;
        maximumTicketPrice?: Money;
    };
    seriesDates?: Array<
        Pick<Event, "id" | "start" | "end" | "url" | "status" | "locale">
    >;
}

export interface CopyEvent {
    name?: string;
    start_date?: string;
    end_date?: string;
    timezone?: string;
    summary?: string;
}

/**
 * Use an iCalendar recurrence rule with a UTC `DTSTART` and, if present, a UTC
 * `UNTIL`. Express the duration of each occurrence in seconds.
 */
export interface ScheduleInput {
    occurrence_duration: number;
    recurrence_rule: string;
}

export interface Schedule {
    id: string;
    occurrenceDuration: number;
    recurrenceRule: string;
    createdEventIds: string[];
}

type EventPage = Page<"events", Event>;

/** Work with drafts, published events, series and individual occurrences. */
export class EventsApi extends ResourceApi {
    /**
     * Retrieve one event with optional related records.
     *
     * @param id - The event ID.
     * @param options - Use `expand` to include records such as the venue or
     *     organiser.
     *
     * @returns The event with any requested expansions available to this account.
     *
     * @example
     * const event = await client.events.get(eventId, {
     *     expand: ["venue", "organizer", "ticket_availability"],
     * });
     */
    get(id: string, options?: RequestOptions): Promise<Event> {
        return this.api.get(path`/events/${id}/`, options);
    }

    /**
     * Fetch the full event description separately from the listing summary.
     *
     * @param id - The event ID.
     * @param options - Expansions and request controls.
     *
     * @returns The description as HTML. Sanitise it before rendering in a page.
     */
    description(
        id: string,
        options?: RequestOptions,
    ): Promise<{ description: string }> {
        return this.api.get(path`/events/${id}/description/`, options);
    }

    /**
     * Retrieve the parent record for a recurring event.
     *
     * @param seriesId - The ID of the series parent.
     * @param options - Expansions and request controls.
     *
     * @returns The series as an event, with `seriesDates` when available.
     */
    getSeries(seriesId: string, options?: RequestOptions): Promise<Event> {
        return this.api.get(path`/series/${seriesId}/`, options);
    }

    /**
     * Browse events managed by an organisation.
     *
     * @param organizationId - The organisation ID from an accessible membership.
     * @param options - Filters for status, date, ordering and series, plus page
     *     selection.
     *
     * @returns One page of events, including series parents when requested.
     *
     * @example
     * const page = await client.events.listByOrganization(organizationId, {
     *     query: { time_filter: "current_future", order_by: "start_asc" },
     *     expand: ["venue"],
     * });
     */
    listByOrganization(
        organizationId: string,
        options?: ListOptions<EventFilters>,
    ): Promise<EventPage> {
        return this.api.list(
            path`/organizations/${organizationId}/events/`,
            "events",
            options,
        );
    }

    /**
     * Find events at a particular location.
     *
     * @param venueId - The venue shared by the events.
     * @param options - Start date range, publication status, ordering and
     *     `only_public` filter.
     *
     * @returns One page of matching events visible to the caller.
     */
    listByVenue(
        venueId: string,
        options?: ListOptions<
            RangeFilter & {
                status?: StatusFilter;
                order_by?: OrderBy;
                only_public?: boolean;
            }
        >,
    ): Promise<EventPage> {
        return this.api.list(
            path`/venues/${venueId}/events/`,
            "events",
            options,
        );
    }

    /**
     * Browse the individual occurrences of a recurring event.
     *
     * @param seriesId - The ID of the series parent.
     * @param options - Use `time_filter` or the `start_date` range keys to select
     *     dates.
     *
     * @returns One page of occurrences, each with its own event ID.
     */
    listBySeries(
        seriesId: string,
        options?: ListOptions<RangeFilter & { time_filter?: TimeFilter }>,
    ): Promise<EventPage> {
        return this.api.list(
            path`/series/${seriesId}/events/`,
            "events",
            options,
        );
    }

    /**
     * Create a draft for an organisation to configure before publication.
     *
     * @param organizationId - The organisation that will own the draft.
     * @param event - Listing fields with UTC timestamps, time zones and currency.
     * @param options - Expansions and request controls.
     *
     * @returns The draft with the ID needed to add tickets and publish it.
     *
     * @example
     * const draft = await client.events.create(organizationId, {
     *     name: { html: "Open day" },
     *     start: { utc: "2030-06-01T01:00:00Z", timezone: "Australia/Perth" },
     *     end: { utc: "2030-06-01T07:00:00Z", timezone: "Australia/Perth" },
     *     currency: "AUD",
     * });
     */
    create(
        organizationId: string,
        event: EventInput,
        options?: RequestOptions,
    ): Promise<Event> {
        return this.api.post(
            path`/organizations/${organizationId}/events/`,
            { event },
            options,
        );
    }

    /**
     * Edit selected fields on an existing event.
     *
     * @param id - The event ID.
     * @param event - Fields to change, using API keys such as `venue_id`.
     * @param options - Expansions and request controls.
     *
     * @returns The event after Eventbrite applies the changes.
     */
    update(
        id: string,
        event: Partial<EventInput>,
        options?: RequestOptions,
    ): Promise<Event> {
        return this.api.post(path`/events/${id}/`, { event }, options);
    }

    /**
     * Generate occurrences for an existing series parent.
     *
     * @param id - The ID of the series parent.
     * @param schedule - The recurrence rule and duration of each occurrence in
     *     seconds.
     * @param options - Expansions and request controls.
     *
     * @returns The saved schedule with the generated IDs in `createdEventIds`.
     *
     * @example
     * const schedule = await client.events.createSchedule(seriesId, {
     *     occurrence_duration: 3600,
     *     recurrence_rule: "DTSTART:20300601T010000Z\nRRULE:FREQ=WEEKLY;COUNT=3",
     * });
     */
    createSchedule(
        id: string,
        schedule: ScheduleInput,
        options?: RequestOptions,
    ): Promise<Schedule> {
        return this.api.post(
            path`/events/${id}/schedules/`,
            { schedule },
            options,
        );
    }

    /**
     * Duplicate an event, optionally overriding its listing details.
     *
     * @param id - The source event ID.
     * @param changes - Replacement name, dates, time zone or summary for the
     *     copy.
     * @param options - Expansions and request controls.
     *
     * @returns The new event with a distinct ID.
     */
    copy(
        id: string,
        changes: CopyEvent = {},
        options?: RequestOptions,
    ): Promise<Event> {
        // Send copy overrides at the top level because this route has no event wrapper
        return this.api.post(path`/events/${id}/copy/`, changes, options);
    }

    /**
     * Submit a configured event for publication.
     *
     * @param id - The event ID.
     * @param options - Expansions and request controls.
     *
     * @returns Eventbrite's `published` flag for this request.
     *
     * @throws {EventbriteError} If Eventbrite rejects an incomplete listing.
     */
    publish(
        id: string,
        options?: RequestOptions,
    ): Promise<{ published: boolean }> {
        return this.api.post(path`/events/${id}/publish/`, undefined, options);
    }

    /**
     * Withdraw a published listing while keeping its event record.
     *
     * @param id - The event ID.
     * @param options - Expansions and request controls.
     *
     * @returns Eventbrite's `unpublished` flag for this request.
     */
    unpublish(
        id: string,
        options?: RequestOptions,
    ): Promise<{ unpublished: boolean }> {
        return this.api.post(
            path`/events/${id}/unpublish/`,
            undefined,
            options,
        );
    }

    /**
     * Mark an event as cancelled while retaining its record.
     *
     * @param id - The event ID.
     * @param options - Expansions and request controls.
     *
     * @returns The cancellation result under the API's `canceled` key.
     */
    cancel(
        id: string,
        options?: RequestOptions,
    ): Promise<{ canceled: boolean }> {
        return this.api.post(path`/events/${id}/cancel/`, undefined, options);
    }

    /**
     * Permanently remove an event when Eventbrite permits deletion.
     *
     * @param id - The event ID.
     * @param options - Expansions and request controls.
     *
     * @returns The deletion result reported by Eventbrite.
     */
    delete(id: string, options?: RequestOptions): Promise<Deleted> {
        return this.api.remove(path`/events/${id}/`, options);
    }

    /**
     * Call the retired public event search route for legacy integrations.
     *
     * @param options - Legacy search parameters and request controls.
     *
     * @returns One page of matches if the route is available.
     *
     * @deprecated Eventbrite closed public search in December 2019. Use
     *     `listByOrganization` or `listByVenue` for a known scope.
     */
    search(options?: RequestOptions): Promise<EventPage> {
        return this.api.list("/events/search/", "events", options);
    }
}
