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
import {
    type EventbritePageResult,
    type EventbriteResult,
    failure,
    toResult,
} from "./result";
import type {
    Address,
    ContactListPreferences,
    Resource,
    Strings,
} from "./types";
import type { User } from "./users";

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

export interface Team extends Resource {
    name: string;
    creator?: User;
    created?: string;
    changed?: string;
    attendee_count?: number;
    token?: string | false;
    event_id?: string;
    date_joined?: string;
    spots_left?: number;
    /** Whether joining this team requires a password. */
    has_password?: boolean;
    is_full?: boolean;
    /** Team thumbnail URL, or false when the team has no logo. */
    logo?: string | false;
    is_team_member?: boolean;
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
    team?: Team | null;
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

export interface TeamInput {
    name?: string;
    password?: string;
    preferred_start_time?: string;
}

export type AttendeeListOptions = PageOptions &
    ReadOptions<"attendee"> &
    Exclusive<
        | ({ event: string } & AttendeeFilters)
        | {
              organization: string;
              status?: "attending" | "not_attending";
              changed_since?: string;
          }
        | { event: string; team: string }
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
        if (options.team !== undefined)
            return {
                ...base,
                path: path`/events/${options.event}/teams/${options.team}/attendees/`,
                params: filters(options, ["event", "team"]),
            };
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

export type TeamListOptions = PageOptions & { event: string; term?: string };

/**
 * Eventbrite lists team routes in the v3 reference, but the public API can
 * return NOT_FOUND for the path itself. Use attendees.list({ event }) for registrations.
 */
export class TeamsApi extends CollectionService<Team, TeamListOptions> {
    protected endpoint(options: TeamListOptions): ListEndpoint {
        const { event, term } = options;
        return {
            path:
                term === undefined
                    ? path`/events/${event}/teams/`
                    : path`/events/${event}/teams/search/`,
            key: "teams",
            params: filters(options, ["event"], ["term"]),
        };
    }

    /** Search one page by name. Pass the same term to stream for a longer search. */
    search(
        options: TeamListOptions & { term: string },
    ): Promise<EventbritePageResult<Team>> {
        if (typeof options?.term !== "string" || !options.term.trim())
            return Promise.resolve(
                failure(new EventbriteError("INVALID_FILTER")),
            );
        return this.list(options);
    }

    /** Read a team in an event. */
    get(
        options: Controls & { event: string; team: string },
    ): Promise<EventbriteResult<Team>> {
        return toResult(() =>
            this.api.get<Team>(
                path`/events/${options.event}/teams/${options.team}/`,
                options,
            ),
        );
    }

    /** Use the same event ID in the route and in the required team payload. */
    create(
        options: Controls & { event: string; input: TeamInput },
    ): Promise<EventbriteResult<Team>> {
        return toResult(() =>
            this.api.post<Team>(
                path`/events/${options.event}/teams/create/`,
                { ...options.input, public_event_id: options.event },
                options,
            ),
        );
    }

    /** Exchange a team password for its access token. */
    checkPassword(
        options: Controls & { event: string; team: string; password: string },
    ): Promise<EventbriteResult<{ token: string }>> {
        return toResult(() =>
            this.api.post<{ token: string }>(
                path`/events/${options.event}/teams/${options.team}/check_password/`,
                { password: options.password },
                options,
            ),
        );
    }
}
