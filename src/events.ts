import {
    CollectionService,
    type Exclusive,
    filters,
    type ListEndpoint,
} from "./baseApi";
import type { Category, Format, Subcategory, Venue } from "./catalog";
import type { Controls, Expand, Expanded, ReadOptions } from "./expansions";
import type { BasicInventoryInfo } from "./inventory";
import type { Image } from "./media";
import type { PageOptions } from "./pagination";
import { path } from "./request";
import { type EventbriteResult, toResult } from "./result";
import type { TicketClass } from "./tickets";
import type {
    Deleted,
    EventTime,
    Html,
    LocalTime,
    Money,
    NullableText,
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
    description?: NullableText;
    long_description?: NullableText;
    logo_id?: string | null;
    logo?: Image;
    url?: string;
    vanity_url?: string | null;
    organization_id?: string;
    website?: string | null;
    disable_marketing_opt_in?: boolean;
    num_past_events?: number;
    num_future_events?: number;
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
    description?: NullableText | null;
    impacted_features?: unknown[];
    // The event embedded in a seat map includes additional listing and delivery settings
    is_ticket_delivery_delayed?: boolean;
    is_ticket_delivery_pending?: boolean;
    current_status?: number;
    is_protected_event?: boolean;
    language?: string;
    user_id?: string;
    tld?: string;
    style_id?: string;
    slugified_name?: string;
    should_not_index_in_search_engines?: boolean;
    survey_type?: string;
    start: LocalTime;
    end: LocalTime;
    url: string;
    vanity_url?: string | null;
    created: string;
    changed: string;
    published?: string | null;
    status: EventStatus;
    currency: string;
    online_event: boolean;
    organization_id?: string;
    organizer_id?: string;
    organizer?: Organizer | null;
    logo_id?: string | null;
    logo?: Image | null;
    venue_id?: string | null;
    venue?: Venue | null;
    format_id?: string | null;
    format?: Format | null;
    category_id?: string | null;
    category?: Category | null;
    subcategory_id?: string | null;
    subcategory?: Subcategory | null;
    listed?: boolean;
    shareable?: boolean;
    invite_only?: boolean;
    show_remaining?: boolean;
    password?: string;
    capacity?: number | null;
    capacity_is_custom?: boolean;
    has_paid_sales?: boolean;
    tx_time_limit?: string | number;
    bookmark_info?: { bookmarked: boolean };
    refund_policy?: string;
    checkout_settings?: {
        country_code?: string;
        currency_code?: string;
        checkout_method?: string;
        offline_settings?: { payment_method: string; instructions?: string }[];
    };
    hide_start_date?: boolean;
    hide_end_date?: boolean;
    locale?: string;
    is_locked?: boolean;
    privacy_setting?: string;
    is_externally_ticketed?: boolean;
    is_series?: boolean;
    is_series_parent?: boolean;
    series_id?: string | null;
    is_reserved_seating?: boolean;
    show_pick_a_seat?: boolean;
    show_seatmap_thumbnail?: boolean;
    show_colors_in_seatmap_thumbnail?: boolean;
    is_free?: boolean;
    source?: string;
    version?: string | null;
    inventory_type?: string;
    facebook_event_id?: string | null;
    ticket_classes?: TicketClass[];
    ticket_availability?: {
        has_available_tickets: boolean;
        minimum_ticket_price?: Money;
        maximum_ticket_price?: Money;
        available_minimum_ticket_price?: Money | null;
        available_maximum_ticket_price?: Money | null;
        is_sold_out: boolean;
        start_sales_date?: LocalTime;
        waitlist_available?: boolean;
    };
    event_sales_status?: {
        sales_status: string;
        start_sales_date?: LocalTime;
        message?: string;
        message_type?: string;
        message_code?: string;
    };
    music_properties?: {
        age_restriction?: string;
        presented_by?: string;
        door_time?: string;
    };
    external_ticketing?: {
        external_url: string;
        ticketing_provider_name: string;
        is_free: boolean;
        minimum_ticket_price?: Money;
        maximum_ticket_price?: Money;
    };
    basic_inventory_info?: BasicInventoryInfo | null;
    publish_settings?: Record<string, unknown> | null;
    listing_properties?: Record<string, unknown> | null;
    has_digital_content?: boolean | null;
    series_dates?: Array<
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
    occurrence_duration: number;
    recurrence_rule: string;
    created_event_ids: string[];
}

export type EventListOptions = PageOptions &
    ReadOptions<"event"> &
    Exclusive<
        | ({ organization: string } & EventFilters)
        | ({
              venue: string;
              status?: StatusFilter;
              order_by?: OrderBy;
              only_public?: boolean;
          } & RangeFilter)
        | ({ series: string; time_filter?: TimeFilter } & RangeFilter)
    >;

const dateRange = ["start_date.range_start", "start_date.range_end"];

export class EventsApi extends CollectionService<Event, EventListOptions> {
    /** Only organisation event lists accept a configurable page size. */
    protected endpoint(options: EventListOptions): ListEndpoint {
        const base = { key: "events", kind: "event" } as const;
        if (options.organization !== undefined)
            return {
                ...base,
                path: path`/organizations/${options.organization}/events/`,
                size: "variable",
                params: filters(
                    options,
                    ["organization"],
                    [
                        "name_filter",
                        "currency_filter",
                        "order_by",
                        "series_filter",
                        "show_series_parent",
                        "status",
                        "event_group_id",
                        "collection_id",
                        "time_filter",
                        "venue_filter",
                        "organizer_filter",
                        "inventory_type_filter",
                        "event_ids_to_exclude",
                        "event_ids",
                        "collection_ids_to_exclude",
                    ],
                ),
            };
        if (options.venue !== undefined)
            return {
                ...base,
                path: path`/venues/${options.venue}/events/`,
                params: filters(
                    options,
                    ["venue"],
                    [...dateRange, "status", "order_by", "only_public"],
                ),
            };
        return {
            ...base,
            path: path`/series/${options.series}/events/`,
            params: filters(options, ["series"], [...dateRange, "time_filter"]),
        };
    }

    /** Retrieve an event with the requested optional relationships in one call. */
    get<const E extends Expand<"event"> | undefined = undefined>(
        options: Controls & { event: string; expand?: E },
    ): Promise<EventbriteResult<Expanded<Event, "event", E>>> {
        return toResult(() =>
            this.api.get<Expanded<Event, "event", E>>(
                path`/events/${options.event}/`,
                options,
                undefined,
                "event",
            ),
        );
    }

    /** Read the separately hosted event description. */
    description(
        options: Controls & { event: string },
    ): Promise<EventbriteResult<{ description: string }>> {
        return toResult(() =>
            this.api.get<{ description: string }>(
                path`/events/${options.event}/description/`,
                options,
            ),
        );
    }

    /** Read the parent event for a recurring series. */
    getSeries<const E extends Expand<"event"> | undefined = undefined>(
        options: Controls & { series: string; expand?: E },
    ): Promise<EventbriteResult<Expanded<Event, "event", E>>> {
        return toResult(() =>
            this.api.get<Expanded<Event, "event", E>>(
                path`/series/${options.series}/`,
                options,
                undefined,
                "event",
            ),
        );
    }

    /** Create a draft. Publication is a separate action. */
    create(
        options: Controls & { organization: string; input: EventInput },
    ): Promise<EventbriteResult<Event>> {
        return toResult(() =>
            this.api.post<Event>(
                path`/organizations/${options.organization}/events/`,
                { event: options.input },
                options,
            ),
        );
    }

    /** Submit only the changes to the event, preserving explicit null values. */
    update(
        options: Controls & { event: string; input: Partial<EventInput> },
    ): Promise<EventbriteResult<Event>> {
        return toResult(() =>
            this.api.post<Event>(
                path`/events/${options.event}/`,
                { event: options.input },
                options,
            ),
        );
    }

    /** Schedule occurrences using a recurrence rule and duration in seconds. */
    createSchedule(
        options: Controls & { event: string; input: ScheduleInput },
    ): Promise<EventbriteResult<Schedule>> {
        return toResult(() =>
            this.api.post<Schedule>(
                path`/events/${options.event}/schedules/`,
                { schedule: options.input },
                options,
            ),
        );
    }

    /** Copy an event with optional overrides for the new draft. */
    copy(
        options: Controls & { event: string; input?: CopyEvent },
    ): Promise<EventbriteResult<Event>> {
        return toResult(() =>
            this.api.post<Event>(
                path`/events/${options.event}/copy/`,
                options.input ?? {},
                options,
            ),
        );
    }

    /** Publish the event once ticketing and listing details are ready. */
    publish(
        options: Controls & { event: string },
    ): Promise<EventbriteResult<{ published: boolean }>> {
        return toResult(() =>
            this.api.post<{ published: boolean }>(
                path`/events/${options.event}/publish/`,
                undefined,
                options,
            ),
        );
    }

    /** Return the event to draft status. */
    unpublish(
        options: Controls & { event: string },
    ): Promise<EventbriteResult<{ unpublished: boolean }>> {
        return toResult(() =>
            this.api.post<{ unpublished: boolean }>(
                path`/events/${options.event}/unpublish/`,
                undefined,
                options,
            ),
        );
    }

    /** Cancel an event without deleting it. */
    cancel(
        options: Controls & { event: string },
    ): Promise<EventbriteResult<{ canceled: boolean }>> {
        return toResult(() =>
            this.api.post<{ canceled: boolean }>(
                path`/events/${options.event}/cancel/`,
                undefined,
                options,
            ),
        );
    }

    /** Delete the event and retain the provider acknowledgement. */
    delete(
        options: Controls & { event: string },
    ): Promise<EventbriteResult<Deleted>> {
        return toResult(() =>
            this.api.remove<Deleted>(path`/events/${options.event}/`, options),
        );
    }
}
