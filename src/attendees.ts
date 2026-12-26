import {
    CollectionService,
    type Exclusive,
    filters,
    type ListEndpoint,
} from "./baseApi";
import { EventbriteError } from "./errors";
import type { Event } from "./events";
import type { Controls, Expand, Expanded, ReadOptions } from "./expansions";
import type { Costs, Order } from "./orders";
import type { PageOptions } from "./pagination";
import { path } from "./request";
import { type EventbriteResult, toResult } from "./result";
import type {
    Address,
    ContactListPreferences,
    Resource,
    Strings,
} from "./types";

export interface AttendeeProfile {
    name?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
    prefix?: string;
    suffix?: string;
    age?: number | string;
    job_title?: string;
    company?: string;
    website?: string;
    blog?: string;
    gender?: string;
    birth_date?: string;
    cell_phone?: string;
    work_phone?: string;
    addresses?: Partial<
        Record<"home" | "ship" | "work" | "bill", Address | null>
    >;
}

export interface Answer {
    question_id: string;
    attendee_id?: string;
    question: string;
    type: string;
    answer: string | string[] | null;
}

export interface Barcode {
    barcode: string;
    status: "used" | "unused" | "refunded";
    created?: string;
    changed?: string;
    checkin_type?: number;
    is_printed?: boolean;
}

/**
 * One registration. Several attendees can share an order ID, and their profile
 * details can differ from the buyer's.
 */
export interface Attendee extends Resource {
    created: string;
    changed: string;
    quantity?: number;
    release_time_utc?: string | null;
    ticket_class_id: string;
    ticket_class_name?: string;
    profile: AttendeeProfile;
    questions?: {
        id: string;
        label: string;
        type: string;
        required: boolean;
    }[];
    answers?: Answer[] | null;
    barcodes?: Barcode[];
    affiliate?: string | null;
    checked_in: boolean;
    cancelled: boolean;
    refunded: boolean;
    costs?: Costs;
    status: string;
    event_id: string;
    event?: Event | null;
    order_id: string;
    order?: Order | null;
    guestlist_id?: string | null;
    invited_by?: string | null;
    assigned_unit?: {
        unit_id: string;
        description?: string;
        location_image?: { url: string; x: number; y: number } | null;
        labels?: string[];
        titles?: string[];
    } | null;
    delivery_method?:
        | "electronic"
        | "will_call"
        | "standard_shipping"
        | "third_party_shipping"
        | null;
    variant_id?: string | null;
    promotional_code?: Record<string, unknown> | null;
    assigned_number?: string | number | null;
    survey?: Record<string, unknown> | null;
    survey_responses?: Record<string, unknown>;
    contact_list_preferences?: ContactListPreferences | null;
}

export type AttendeeFilters = {
    status?: "attending" | "not_attending" | "unpaid";
    attendee_ids?: Strings;
} & (
    | { changed_since: string; last_item_seen?: string | number }
    | { changed_since?: never; last_item_seen?: never }
);

export type AttendeeListOptions = PageOptions &
    ReadOptions<"attendee"> &
    Exclusive<
        | ({ event: string } & AttendeeFilters)
        | {
              organization: string;
              status?: "attending" | "not_attending";
              changed_since?: string;
          }
    >;

export class AttendeesApi extends CollectionService<
    Attendee,
    AttendeeListOptions
> {
    /** An incremental filter stays in effect across every page of an export. */
    protected endpoint(options: AttendeeListOptions): ListEndpoint {
        const base = { key: "attendees", kind: "attendee" } as const;
        if (options.organization !== undefined) {
            if (
                options.status !== undefined &&
                !["attending", "not_attending"].includes(options.status)
            )
                throw new EventbriteError("INVALID_FILTER");
            return {
                ...base,
                path: path`/organizations/${options.organization}/attendees/`,
                params: filters(
                    options,
                    ["organization"],
                    ["status", "changed_since"],
                ),
            };
        }
        if (
            options.last_item_seen !== undefined &&
            !options.changed_since?.trim()
        )
            throw new EventbriteError("INVALID_FILTER");
        return {
            ...base,
            path: path`/events/${options.event}/attendees/`,
            params: filters(
                options,
                ["event"],
                ["status", "changed_since", "attendee_ids", "last_item_seen"],
            ),
        };
    }

    /** Read a single attendee in the context of their event. */
    get<const E extends Expand<"attendee"> | undefined = undefined>(
        options: Controls & { event: string; attendee: string; expand?: E },
    ): Promise<EventbriteResult<Expanded<Attendee, "attendee", E>>> {
        return toResult(() =>
            this.api.get<Expanded<Attendee, "attendee", E>>(
                path`/events/${options.event}/attendees/${options.attendee}/`,
                options,
                undefined,
                "attendee",
            ),
        );
    }
}
