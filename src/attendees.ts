import { ResourceApi } from "./baseApi";
import type { Event } from "./events";
import type { Costs, Order } from "./orders";
import { path } from "./request";
import type {
    Address,
    ListOptions,
    Page,
    RequestOptions,
    Resource,
    Strings,
} from "./types";
import type { User } from "./users";

export interface AttendeeProfile {
    name?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    prefix?: string;
    suffix?: string;
    age?: number | string;
    jobTitle?: string;
    company?: string;
    website?: string;
    blog?: string;
    gender?: string;
    birthDate?: string;
    cellPhone?: string;
    workPhone?: string;
    addresses?: Partial<
        Record<"home" | "ship" | "work" | "bill", Address | null>
    >;
}

export interface Answer {
    questionId: string;
    attendeeId?: string;
    question: string;
    type: string;
    answer: string | string[] | null;
}

export interface Barcode {
    barcode: string;
    status: "used" | "unused" | "refunded";
    created?: string;
    changed?: string;
    checkinType?: number;
    isPrinted?: boolean;
}

export interface Team extends Resource {
    name: string;
    creator?: User;
    created?: string;
    changed?: string;
    attendeeCount?: number;
    token?: string | false;
    eventId?: string;
    dateJoined?: string;
    spotsLeft?: number;
}

/**
 * One registration. Several attendees can share an order ID, and their profile
 * details can differ from the buyer's.
 */
export interface Attendee extends Resource {
    created: string;
    changed: string;
    ticketClassId: string;
    ticketClassName?: string;
    profile: AttendeeProfile;
    questions?: {
        id: string;
        label: string;
        type: string;
        required: boolean;
    }[];
    answers?: Answer[];
    barcodes?: Barcode[];
    team?: Team | null;
    affiliate?: string | null;
    checkedIn: boolean;
    cancelled: boolean;
    refunded: boolean;
    costs?: Costs;
    status: string;
    eventId: string;
    event?: Event;
    orderId: string;
    order?: Order;
    guestlistId?: string | null;
    invitedBy?: string | null;
    assignedUnit?: {
        unitId: string;
        description?: string;
        locationImage?: { url: string; x: number; y: number } | null;
        labels?: string[];
        titles?: string[];
    } | null;
    deliveryMethod?: string;
    variantId?: string | null;
    surveyResponses?: Record<string, unknown>;
    contactListPreferences?: Record<string, unknown>;
}

export type AttendeeFilters = {
    status?: "attending" | "not_attending" | "unpaid";
    changed_since?: string;
    last_item_seen?: string | number;
    attendee_ids?: Strings;
};

export interface TeamInput {
    name?: string;
    password?: string;
    preferred_start_time?: string;
}

type AttendeePage = Page<"attendees", Attendee>;

/** Retrieve attendees with incremental filters scoped to the requested event or organization. */
export class AttendeesApi extends ResourceApi {
    /**
     * Look up a single registration within an event.
     *
     * @param eventId - The ID of the event to which the record belongs.
     * @param attendeeId - The registration ID assigned to this attendee.
     * @param options - Request `order` in `expand` to include the buyer's order.
     *
     * @returns The attendee's profile, ticket and attendance status.
     */
    get(
        eventId: string,
        attendeeId: string,
        options?: RequestOptions,
    ): Promise<Attendee> {
        return this.api.get(
            path`/events/${eventId}/attendees/${attendeeId}/`,
            options,
        );
    }

    /**
     * Read registrations for a full or incremental event import.
     *
     * @param eventId - The event whose registrations to read.
     * @param options - Filter by IDs, status or `changed_since` and select a
     *     page.
     *
     * @returns One page of attendees matching the supplied filters.
     *
     * @example
     * const page = await client.attendees.listByEvent(eventId, {
     *     query: { changed_since: "2026-01-01T00:00:00Z" },
     *     expand: ["order"],
     * });
     */
    listByEvent(
        eventId: string,
        options?: ListOptions<AttendeeFilters>,
    ): Promise<AttendeePage> {
        return this.api.list(
            path`/events/${eventId}/attendees/`,
            "attendees",
            options,
        );
    }

    /**
     * Read attendee changes across an organisation's events.
     *
     * @param organizationId - The organisation managing the events.
     * @param options - Attendance status, `changed_since` and page selection.
     *
     * @returns One page of registrations, each with its source `eventId`.
     */
    listByOrganization(
        organizationId: string,
        options?: ListOptions<{
            status?: "attending" | "not_attending";
            changed_since?: string;
        }>,
    ): Promise<AttendeePage> {
        return this.api.list(
            path`/organizations/${organizationId}/attendees/`,
            "attendees",
            options,
        );
    }

    /**
     * Restrict an event's attendee list to one team.
     *
     * @param eventId - The ID of the event to which the record belongs.
     * @param teamId - The ID of a team registered for this event.
     * @param options - Page selection, expansions and request controls.
     *
     * @returns One page of registrations assigned to the team.
     */
    listByTeam(
        eventId: string,
        teamId: string,
        options?: ListOptions,
    ): Promise<AttendeePage> {
        return this.api.list(
            path`/events/${eventId}/teams/${teamId}/attendees/`,
            "attendees",
            options,
        );
    }
}

/** Team credentials are sent in the request body only. */
export class TeamsApi extends ResourceApi {
    /**
     * Find teams registered for an event.
     *
     * @param eventId - The event hosting the teams.
     * @param options - Page selection, expansions and request controls.
     *
     * @returns One page of teams and any available membership counts.
     */
    listByEvent(
        eventId: string,
        options?: ListOptions,
    ): Promise<Page<"teams", Team>> {
        return this.api.list(path`/events/${eventId}/teams/`, "teams", options);
    }

    /**
     * Inspect a team before looking up its members.
     *
     * @param eventId - The ID of the event to which the record belongs.
     * @param teamId - The ID of a team registered for this event.
     * @param options - Expansions and request controls.
     *
     * @returns The team and any available capacity details.
     */
    get(
        eventId: string,
        teamId: string,
        options?: RequestOptions,
    ): Promise<Team> {
        return this.api.get(path`/events/${eventId}/teams/${teamId}/`, options);
    }

    /**
     * Register a team for an event, optionally protecting it with a password.
     *
     * @param eventId - The event that will host the team.
     * @param team - Team details, including any password and preferred start
     *     time.
     * @param options - Expansions and request controls.
     *
     * @returns The new team, including its Eventbrite ID.
     */
    create(
        eventId: string,
        team: TeamInput,
        options?: RequestOptions,
    ): Promise<Team> {
        // Keep the event ID in the body consistent with the route
        return this.api.post(
            path`/events/${eventId}/teams/create/`,
            { ...team, public_event_id: eventId },
            options,
        );
    }

    /**
     * Verify the password for a protected event team.
     *
     * @param eventId - The ID of the event to which the record belongs.
     * @param teamId - The ID of a team registered for this event.
     * @param password - The password supplied by the prospective team member.
     * @param options - Expansions and request controls.
     *
     * @returns A team token. Keep it private and out of logs.
     */
    checkPassword(
        eventId: string,
        teamId: string,
        password: string,
        options?: RequestOptions,
    ): Promise<{ token: string }> {
        return this.api.post(
            path`/events/${eventId}/teams/${teamId}/check_password/`,
            { password },
            options,
        );
    }

    /**
     * Find teams by a search term within one event.
     *
     * @param eventId - The event to search.
     * @param term - The search text to send with the page filters.
     * @param options - Page selection, expansions and request controls.
     *
     * @returns One page of matching teams.
     */
    search(
        eventId: string,
        term: string,
        options?: ListOptions,
    ): Promise<Page<"teams", Team>> {
        return this.api.list(path`/events/${eventId}/teams/search/`, "teams", {
            ...options,
            query: { ...options?.query, term },
        });
    }
}
