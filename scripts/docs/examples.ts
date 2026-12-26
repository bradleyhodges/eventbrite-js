import type { ContentInput, EventbriteClient } from "../../src";
import {
    attendee as ATTENDEE,
    capacity as CAPACITY,
    displaySettings,
    event as eventRecord,
    order as ORDER,
    buyerSettings as SETTINGS,
    ticketClass as TICKET,
    inventoryTier as TIER,
    venue as VENUE,
} from "./samples";

// The reference still lists these actions. Keep their migration guidance outside callable paths
export const RETIRED_ROUTES = [
    {
        target: "GET /events/search/",
        line: 1513,
        replacement:
            "List events by organisation, venue or series. Global search has closed.",
    },
    {
        target: "GET /webhooks/",
        line: 4521,
        replacement: "Use webhooks.list with an organisation ID.",
    },
    {
        target: "POST /webhooks/",
        line: 4480,
        replacement: "Use webhooks.create with an organisation ID.",
    },
];

/** Compare each SDK call with the public reference section and Blueprint action line. */
export interface Route {
    source: [section: string, line: number];
    target: `${"GET" | "POST" | "DELETE"} ${string}`;
    invoke: (client: EventbriteClient) => Promise<{
        data: unknown;
        error: unknown;
        count: number | null;
        meta: unknown;
    }>;
    /** Distinguishes the HTTP routes behind one public method. */
    variant?: string;
    body?: object;
    envelope?: string;
    response: object | null;
    collection?: string;
    note?: string;
}

const CREATED = "2026-12-01T04:00:00Z";
const USER = { id: "400000001234", first_name: "Taylor", last_name: "Example" };
const ORGANIZATION = {
    id: eventRecord.organization_id,
    name: "Community Makers",
    locale: null,
};
const DRAFT = {
    name: { html: eventRecord.name.html },
    currency: "AUD",
    start: { timezone: "Australia/Perth", utc: "2030-03-01T00:00:00Z" },
    end: { timezone: "Australia/Perth", utc: "2030-03-01T02:00:00Z" },
};
const EVENT = {
    ...eventRecord,
    status: "draft",
    published: null,
    name: { text: DRAFT.name.html, html: DRAFT.name.html },
};
/** Keep linked identifiers consistent when showing a copy or a separate event series. */
const relatedEvent = (id: string) => ({
    ...EVENT,
    id,
    resource_uri: `https://www.eventbriteapi.com/v3/events/${id}/`,
    url: `https://www.eventbrite.com.au/e/${id}`,
});

const SCHEDULE = {
    recurrence_rule: "DTSTART:20300301T000000Z\nRRULE:FREQ=DAILY;COUNT=3",
    occurrence_duration: 3600,
};
const TEAM = {
    id: "4",
    event_id: eventRecord.id,
    name: "A & B Robotics",
    spots_left: 7,
};
const CATEGORY = {
    id: "102",
    name: "Science & Technology",
    name_localized: "Science & Technology",
};
const SUBCATEGORY = { id: "2004", name: "High Tech" };
const FORMAT = { id: "100", name: "Other" };
const PHOTO = { id: "1", url: "https://example.org/photo.jpg" };
const DISCOUNT = {
    type: "public",
    percent_off: "10.00",
    event_id: eventRecord.id,
} as const;
const PRICE = {
    base_price: "AUD,2500",
    country: "AU",
    scope: { type: "event", identifier: eventRecord.id },
} as const;
const MONEY = { currency: "AUD", display: "$25.00", value: 2500 };
const ZERO = { currency: "AUD", display: "$0.00", value: 0 };
const PERIOD = { date: "2026-12-20", date_localized: "20 December 2026" };
const CONTENT: ContentInput = {
    modules: [{ type: "text", data: { body: { text: "Doors at 7" } } }],
    publish: false,
};
const PAGE = {
    modules: CONTENT.modules.map((module) => ({ ...module, id: "1" })),
    purpose: "listing",
    page_version_number: "3",
};
const TEXT = {
    text_code: "event_cancelled",
    message: "Event cancelled",
} as const;
const OVERRIDE = {
    ...TEXT,
    default_message: "Cancelled",
    message_type: "text",
};
const QUESTION = {
    question: { html: "Which session?" },
    type: "text",
} as const;
const CUSTOM = {
    id: "3",
    type: "text",
    required: false,
    question: { ...QUESTION.question, text: QUESTION.question.html },
};
const DEFAULT = {
    id: "email",
    type: "email",
    required: true,
    question: { text: "Email", html: "Email" },
};
const SEAT_MAP = {
    id: "7",
    event_id: eventRecord.id,
    venue_id: VENUE.id,
    name: "Stalls",
    capacity: 20,
};
const GROUP = { id: "1", name: "VIP", status: "live" };
const WEBHOOK = {
    endpoint_url: "https://example.org/hooks",
    actions: ["event.created", "order.placed"],
} as const;
const DELETED = { deleted: true };
const PAGINATION = {
    page_number: 1,
    page_size: 50,
    page_count: 1,
    object_count: 1,
    has_more_items: false,
};
const CANNED_PATH =
    "The SDK retains the previously observed plural route. The reference uses singular /event/ without a final slash. Verify before changing it.";

/**
 * Give ordinary lists a native collection key and one complete synthetic page.
 *
 * @param collection - Exact provider key, including underscores.
 * @param row - One example of a returned record.
 *
 * @returns A fixture for testing both the HTTP payload and the normalised result.
 */
const page = (
    collection: string,
    row: object,
): Pick<Route, "collection" | "response"> => ({
    collection,
    response: { [collection]: [row], pagination: PAGINATION },
});

// Each input is type checked against the public client and independently checked on the wire
export const ROUTES: Route[] = [
    {
        source: ["user", 4356],
        target: "GET /users/me/",
        invoke: (client) => client.users.me(),
        response: USER,
    },
    {
        source: ["user", 4342],
        target: `GET /users/${USER.id}/`,
        invoke: (client) => client.users.get({ user: USER.id }),
        response: USER,
    },
    {
        source: ["organization", 3025],
        target: "GET /users/me/organizations/",
        invoke: (client) => client.organizations.list(),
        variant: "mine",
        ...page("organizations", ORGANIZATION),
    },
    {
        source: ["organization", 3037],
        target: `GET /users/${USER.id}/organizations/`,
        invoke: (client) => client.organizations.list({ user: USER.id }),
        variant: "user",
        ...page("organizations", ORGANIZATION),
    },
    {
        source: ["organizations-members", 2969],
        target: `GET /organizations/${eventRecord.organization_id}/members/`,
        invoke: (client) =>
            client.members.list({ organization: eventRecord.organization_id }),
        ...page("members", { user_id: USER.id, user: USER }),
        note: "The Blueprint omits the response schema. The members collection needs a live check.",
    },
    {
        source: ["organization-roles", 2990],
        target: `GET /organizations/${eventRecord.organization_id}/roles/`,
        invoke: (client) =>
            client.roles.list({ organization: eventRecord.organization_id }),
        collection: "roles",
        response: {
            roles: [
                {
                    id: "6",
                    organization_id: eventRecord.organization_id,
                    name: "Owner",
                    description: "Event organiser",
                },
            ],
            pagination: { has_more_items: false },
        },
    },
    {
        source: ["event", 1819],
        target: `GET /events/${eventRecord.id}/?expand=logo%2Cvenue%2Corganizer`,
        invoke: (client) =>
            client.events.get({
                event: eventRecord.id,
                expand: ["logo", "venue", "organizer"],
            }),
        response: {
            ...EVENT,
            logo: PHOTO,
            venue: null,
            organizer: { id: "7", name: "Taylor" },
        },
    },
    {
        source: ["event-description", 1430],
        target: `GET /events/${eventRecord.id}/description/`,
        invoke: (client) =>
            client.events.description({ event: eventRecord.id }),
        response: { description: "<p>Doors at 7</p>" },
    },
    {
        source: ["event-series", 1593],
        target: "GET /series/3/",
        invoke: (client) => client.events.getSeries({ series: "3" }),
        response: {
            ...relatedEvent("3"),
            is_series: true,
            is_series_parent: true,
        },
    },
    {
        source: ["event", 1966],
        target: `GET /organizations/${eventRecord.organization_id}/events/?event_ids=${eventRecord.id}&page_size=10`,
        invoke: (client) =>
            client.events.list({
                organization: eventRecord.organization_id,
                event_ids: [eventRecord.id],
                limit: 10,
            }),
        variant: "organization",
        ...page("events", EVENT),
    },
    {
        source: ["event", 1933],
        target: `GET /venues/${VENUE.id}/events/`,
        invoke: (client) => client.events.list({ venue: VENUE.id }),
        variant: "venue",
        ...page("events", EVENT),
    },
    {
        source: ["event", 2037],
        target: "GET /series/3/events/",
        invoke: (client) => client.events.list({ series: "3" }),
        variant: "series",
        ...page("events", EVENT),
    },
    {
        source: ["event", 1839],
        target: `POST /organizations/${eventRecord.organization_id}/events/`,
        invoke: (client) =>
            client.events.create({
                organization: eventRecord.organization_id,
                input: DRAFT,
            }),
        envelope: "event",
        body: { event: DRAFT },
        response: EVENT,
    },
    {
        source: ["event", 1878],
        target: `POST /events/${eventRecord.id}/`,
        invoke: (client) =>
            client.events.update({
                event: eventRecord.id,
                input: { listed: false },
            }),
        envelope: "event",
        body: { event: { listed: false } },
        response: { ...eventRecord, listed: false },
    },
    {
        source: ["event", 2136],
        target: `POST /events/${eventRecord.id}/copy/`,
        invoke: (client) =>
            client.events.copy({
                event: eventRecord.id,
                input: { name: "Copy" },
            }),
        body: { name: "Copy" },
        response: {
            ...relatedEvent("2000000123457"),
            name: { html: "Copy", text: "Copy" },
        },
    },
    {
        source: ["event-schedule", 1475],
        target: `POST /events/${eventRecord.id}/schedules/`,
        invoke: (client) =>
            client.events.createSchedule({
                event: eventRecord.id,
                input: SCHEDULE,
            }),
        envelope: "schedule",
        body: { schedule: SCHEDULE },
        response: { ...SCHEDULE, id: "1", created_event_ids: ["8", "9", "10"] },
    },
    {
        source: ["event", 2072],
        target: `POST /events/${eventRecord.id}/publish/`,
        invoke: (client) => client.events.publish({ event: eventRecord.id }),
        response: { published: true },
    },
    {
        source: ["event", 2109],
        target: `POST /events/${eventRecord.id}/unpublish/`,
        invoke: (client) => client.events.unpublish({ event: eventRecord.id }),
        response: { unpublished: true },
    },
    {
        source: ["event", 2164],
        target: `POST /events/${eventRecord.id}/cancel/`,
        invoke: (client) => client.events.cancel({ event: eventRecord.id }),
        response: { canceled: true },
    },
    {
        source: ["event", 2191],
        target: `DELETE /events/${eventRecord.id}/`,
        invoke: (client) => client.events.delete({ event: eventRecord.id }),
        response: DELETED,
    },
    {
        source: ["attendee", 897],
        target: `GET /events/${eventRecord.id}/attendees/${ATTENDEE.id}/`,
        invoke: (client) =>
            client.attendees.get({
                event: eventRecord.id,
                attendee: ATTENDEE.id,
            }),
        response: ATTENDEE,
    },
    {
        source: ["attendee", 912],
        target: `GET /events/${eventRecord.id}/attendees/?changed_since=2026-01-01T00%3A00%3A00Z`,
        invoke: (client) =>
            client.attendees.list({
                event: eventRecord.id,
                changed_since: "2026-01-01T00:00:00Z",
                limit: 50,
            }),
        variant: "event",
        ...page("attendees", ATTENDEE),
    },
    {
        source: ["attendee", 935],
        target: `GET /organizations/${eventRecord.organization_id}/attendees/`,
        invoke: (client) =>
            client.attendees.list({
                organization: eventRecord.organization_id,
            }),
        variant: "organization",
        ...page("attendees", ATTENDEE),
    },
    {
        source: ["event-teams", 1649],
        target: `GET /events/${eventRecord.id}/teams/4/attendees/`,
        invoke: (client) =>
            client.attendees.list({ event: eventRecord.id, team: "4" }),
        variant: "team",
        ...page("attendees", ATTENDEE),
    },
    {
        source: ["event-teams", 1613],
        target: `GET /events/${eventRecord.id}/teams/`,
        invoke: (client) => client.teams.list({ event: eventRecord.id }),
        ...page("teams", TEAM),
    },
    {
        source: ["event-teams", 1632],
        target: `GET /events/${eventRecord.id}/teams/4/`,
        invoke: (client) =>
            client.teams.get({ event: eventRecord.id, team: "4" }),
        response: TEAM,
    },
    {
        source: ["event-teams", 1668],
        target: `POST /events/${eventRecord.id}/teams/create/`,
        invoke: (client) =>
            client.teams.create({
                event: eventRecord.id,
                input: { name: TEAM.name },
            }),
        body: { public_event_id: eventRecord.id, name: TEAM.name },
        response: TEAM,
    },
    {
        source: ["event-teams", 1693],
        target: `POST /events/${eventRecord.id}/teams/4/check_password/`,
        invoke: (client) =>
            client.teams.checkPassword({
                event: eventRecord.id,
                team: "4",
                password: "sample",
            }),
        body: { password: "sample" },
        response: { token: "synthetic" },
    },
    {
        source: ["event-teams", 1713],
        target: `GET /events/${eventRecord.id}/teams/search/?term=A+%26+B`,
        invoke: (client) =>
            client.teams.search({ event: eventRecord.id, term: "A & B" }),
        ...page("teams", TEAM),
    },
    {
        source: ["order", 2786],
        target: `GET /orders/${ORDER.id}/?expand=attendees`,
        invoke: (client) =>
            client.orders.get({
                order: ORDER.id,
                expand: ["attendees"],
            }),
        response: { ...ORDER, attendees: [ATTENDEE] },
    },
    {
        source: ["order", 2832],
        target: `GET /events/${eventRecord.id}/orders/`,
        invoke: (client) => client.orders.list({ event: eventRecord.id }),
        variant: "event",
        ...page("orders", ORDER),
    },
    {
        source: ["order", 2807],
        target: `GET /organizations/${eventRecord.organization_id}/orders/`,
        invoke: (client) =>
            client.orders.list({ organization: eventRecord.organization_id }),
        variant: "organization",
        ...page("orders", ORDER),
    },
    {
        source: ["order", 2865],
        target: `GET /users/${USER.id}/orders/`,
        invoke: (client) => client.orders.list({ user: USER.id }),
        variant: "user",
        ...page("orders", ORDER),
    },
    {
        source: ["order", 2891],
        target: `POST /orders/${ORDER.id}/refunds/`,
        invoke: (client) =>
            client.orders.refund({
                order: ORDER.id,
                input: { reason: "duplicate_order" },
            }),
        body: { reason: "duplicate_order" },
        response: null,
        note: "Refunds are restricted to approved organisations. Check the order after an uncertain response.",
    },
    {
        source: ["order", 2939],
        target: `GET /orders/${ORDER.id}/get_retention_policy_information/`,
        invoke: (client) =>
            client.orders.getRetentionPolicy({ order: ORDER.id }),
        response: {
            refund_retention_policy: "no_retain_fee",
            retain_reasons: [],
            no_retain_reasons: ["duplicate_order"],
        },
    },
    {
        source: ["venue", 4389],
        target: `GET /venues/${VENUE.id}/`,
        invoke: (client) => client.venues.get({ venue: VENUE.id }),
        response: VENUE,
    },
    {
        source: ["venue", 4441],
        target: `GET /organizations/${eventRecord.organization_id}/venues/`,
        invoke: (client) =>
            client.venues.list({ organization: eventRecord.organization_id }),
        ...page("venues", VENUE),
    },
    {
        source: ["venue", 4403],
        target: `POST /organizations/${eventRecord.organization_id}/venues/`,
        invoke: (client) =>
            client.venues.create({
                organization: eventRecord.organization_id,
                input: { name: VENUE.name },
            }),
        envelope: "venue",
        body: { venue: { name: VENUE.name } },
        response: VENUE,
    },
    {
        source: ["venue", 4422],
        target: `POST /venues/${VENUE.id}/`,
        invoke: (client) =>
            client.venues.update({ venue: VENUE.id, input: { capacity: 30 } }),
        envelope: "venue",
        body: { venue: { capacity: 30 } },
        response: { ...VENUE, capacity: 30 },
    },
    {
        source: ["categories", 1058],
        target: "GET /categories/",
        invoke: (client) => client.categories.list(),
        ...page("categories", CATEGORY),
    },
    {
        source: ["categories", 1029],
        target: "GET /categories/102/",
        invoke: (client) => client.categories.get({ category: "102" }),
        response: CATEGORY,
    },
    {
        source: ["categories", 1072],
        target: "GET /subcategories/",
        invoke: (client) => client.subcategories.list(),
        ...page("subcategories", SUBCATEGORY),
    },
    {
        source: ["categories", 1043],
        target: "GET /subcategories/2004/",
        invoke: (client) => client.subcategories.get({ subcategory: "2004" }),
        response: SUBCATEGORY,
    },
    {
        source: ["formats", 2240],
        target: "GET /formats/",
        invoke: (client) => client.formats.list(),
        ...page("formats", FORMAT),
    },
    {
        source: ["formats", 2227],
        target: "GET /formats/100/",
        invoke: (client) => client.formats.get({ format: "100" }),
        response: FORMAT,
    },
    {
        source: ["media", 2562],
        target: "GET /media/1/?width=10",
        invoke: (client) => client.media.get({ media: "1", width: 10 }),
        response: PHOTO,
    },
    {
        source: ["media", 2602],
        target: "GET /media/upload/?type=image-event-logo",
        invoke: (client) =>
            client.media.prepareUpload({ type: "image-event-logo" }),
        response: {
            upload_method: "POST",
            upload_url: "https://www.eventbrite.com/upload/",
            file_parameter_name: "file",
            upload_data: { key: "sample" },
            upload_token: "grant",
        },
    },
    {
        source: ["media", 2579],
        target: "POST /media/upload/",
        invoke: (client) =>
            client.media.completeUpload({ upload_token: "grant" }),
        body: { upload_token: "grant" },
        response: PHOTO,
    },
    {
        source: ["discount", 1153],
        target: "GET /discounts/3/",
        invoke: (client) => client.discounts.get({ discount: "3" }),
        response: { ...DISCOUNT, id: "3" },
    },
    {
        source: ["discount", 1209],
        target: `GET /organizations/${eventRecord.organization_id}/discounts/?scope=event&event_id=${eventRecord.id}`,
        invoke: (client) =>
            client.discounts.list({
                organization: eventRecord.organization_id,
                scope: "event",
                event_id: eventRecord.id,
            }),
        ...page("discounts", { ...DISCOUNT, id: "3" }),
    },
    {
        source: ["discount", 1167],
        target: `POST /organizations/${eventRecord.organization_id}/discounts/`,
        invoke: (client) =>
            client.discounts.create({
                organization: eventRecord.organization_id,
                input: DISCOUNT,
            }),
        envelope: "discount",
        body: { discount: DISCOUNT },
        response: { ...DISCOUNT, id: "3" },
    },
    {
        source: ["discount", 1187],
        target: "POST /discounts/3/",
        invoke: (client) =>
            client.discounts.update({ discount: "3", input: { code: "A" } }),
        envelope: "discount",
        body: { discount: { code: "A" } },
        response: { ...DISCOUNT, id: "3", code: "A" },
    },
    {
        source: ["discount", 1258],
        target: "DELETE /discounts/3/",
        invoke: (client) => client.discounts.delete({ discount: "3" }),
        response: { ...DISCOUNT, id: "3" },
    },
    {
        source: ["balance", 966],
        target: `GET /balance/${eventRecord.organization_id}/events/${eventRecord.id}/`,
        invoke: (client) =>
            client.balance.get({
                organization: eventRecord.organization_id,
                event: eventRecord.id,
            }),
        response: {
            balance: {
                organization_id: eventRecord.organization_id,
                event_id: eventRecord.id,
                currency: "AUD",
                value: 0,
            },
        },
        note: "Requires event.billing.payouts_summary. The path example and query table disagree about identifier placement.",
    },
    {
        source: ["pricing", 3117],
        target: "GET /pricing/fee_rates/?country=AU&currency=AUD",
        invoke: (client) =>
            client.pricing.list({ country: "AU", currency: "AUD" }),
        collection: "fee_rates",
        response: {
            fee_rates: [
                {
                    country: "AU",
                    currency: "AUD",
                    percent: "2.50",
                    fee_name: "service",
                },
            ],
            ...PAGINATION,
        },
        note: "Eventbrite returns pagination fields beside the fee rates on this route.",
    },
    {
        source: ["pricing", 3066],
        target: "POST /pricing/calculate_price_for_item/",
        invoke: (client) => client.pricing.calculate({ input: PRICE }),
        body: PRICE,
        response: {
            item_pricing: {
                organizer_share: MONEY,
                total_price: MONEY,
                total_taxes: ZERO,
                total_fees: ZERO,
            },
        },
    },
    {
        source: ["reports", 3382],
        target: `GET /reports/sales/?event_ids=${eventRecord.id}`,
        invoke: (client) =>
            client.reports.sales({ event_ids: [eventRecord.id] }),
        response: {
            timezone: "Australia/Perth",
            event_ids: [eventRecord.id],
            data: [
                {
                    ...PERIOD,
                    totals: {
                        currency: "AUD",
                        gross: 0,
                        net: 0,
                        fees: 0,
                        royalty: 0,
                        quantity: 1,
                    },
                },
            ],
        },
    },
    {
        source: ["reports", 3446],
        target: `GET /reports/attendees/?event_ids=${eventRecord.id}`,
        invoke: (client) =>
            client.reports.attendees({ event_ids: [eventRecord.id] }),
        response: {
            timezone: "Australia/Perth",
            event_ids: [eventRecord.id],
            data: [{ ...PERIOD, totals: { num_attendees: 1, num_orders: 1 } }],
        },
    },
    {
        source: ["display-settings", 1288],
        target: `GET /events/${eventRecord.id}/display_settings/`,
        invoke: (client) =>
            client.displaySettings.get({ event: eventRecord.id }),
        response: { show_map: true },
    },
    {
        source: ["display-settings", 1302],
        target: `POST /events/${eventRecord.id}/display_settings/`,
        invoke: (client) =>
            client.displaySettings.update({
                event: eventRecord.id,
                input: { show_map: false },
            }),
        envelope: "display_settings",
        body: { display_settings: { show_map: false } },
        response: { ...displaySettings, show_map: false },
    },
    {
        source: ["structured-content", 3612],
        target: `GET /events/${eventRecord.id}/structured_content/`,
        invoke: (client) =>
            client.structuredContent.published({ event: eventRecord.id }),
        response: PAGE,
    },
    {
        source: ["structured-content", 3639],
        target: `GET /events/${eventRecord.id}/structured_content/edit/`,
        invoke: (client) =>
            client.structuredContent.working({ event: eventRecord.id }),
        response: PAGE,
    },
    {
        source: ["structured-content", 3667],
        target: `POST /events/${eventRecord.id}/structured_content/3/`,
        invoke: (client) =>
            client.structuredContent.set({
                event: eventRecord.id,
                version: 3,
                input: CONTENT,
            }),
        body: CONTENT,
        response: PAGE,
    },
    {
        source: ["texts-overrides", 3752],
        target: `GET /organizations/${eventRecord.organization_id}/text_overrides/?text_codes=event_cancelled`,
        invoke: (client) =>
            client.textOverrides.get({
                organization: eventRecord.organization_id,
                text_codes: ["event_cancelled"],
            }),
        response: OVERRIDE,
    },
    {
        source: ["texts-overrides", 3786],
        target: `POST /organizations/${eventRecord.organization_id}/text_overrides/`,
        invoke: (client) =>
            client.textOverrides.create({
                organization: eventRecord.organization_id,
                input: { strings: [TEXT] },
            }),
        body: { strings: [TEXT] },
        response: OVERRIDE,
    },
    {
        source: ["questions", 3283],
        target: `GET /events/${eventRecord.id}/questions/`,
        invoke: (client) => client.questions.list({ event: eventRecord.id }),
        ...page("questions", CUSTOM),
    },
    {
        source: ["questions", 3328],
        target: `GET /events/${eventRecord.id}/questions/3/`,
        invoke: (client) =>
            client.questions.get({ event: eventRecord.id, question: "3" }),
        response: CUSTOM,
    },
    {
        source: ["questions", 3303],
        target: `POST /events/${eventRecord.id}/questions/`,
        invoke: (client) =>
            client.questions.create({ event: eventRecord.id, input: QUESTION }),
        envelope: "question",
        body: { question: QUESTION },
        response: CUSTOM,
    },
    {
        source: ["questions", 3346],
        target: `DELETE /events/${eventRecord.id}/questions/3/`,
        invoke: (client) =>
            client.questions.delete({ event: eventRecord.id, question: "3" }),
        response: DELETED,
    },
    {
        source: ["questions", 3181],
        target: `GET /events/${eventRecord.id}/canned_questions/?include_all=true`,
        invoke: (client) =>
            client.defaultQuestions.list({
                event: eventRecord.id,
                include_all: true,
            }),
        ...page("questions", DEFAULT),
    },
    {
        source: ["questions", 3197],
        target: `GET /events/${eventRecord.id}/canned_questions/first_name/`,
        invoke: (client) =>
            client.defaultQuestions.get({
                event: eventRecord.id,
                question: "first_name",
            }),
        response: {
            id: "first_name",
            type: null,
            question: null,
            required: true,
        },
    },
    {
        source: ["questions", 3216],
        target: `POST /events/${eventRecord.id}/canned_questions/`,
        invoke: (client) =>
            client.defaultQuestions.create({
                event: eventRecord.id,
                input: { canned_type: "email" },
            }),
        envelope: "question",
        body: { question: { canned_type: "email" } },
        response: DEFAULT,
    },
    {
        source: ["questions", 3239],
        target: `POST /events/${eventRecord.id}/canned_questions/email/`,
        invoke: (client) =>
            client.defaultQuestions.update({
                event: eventRecord.id,
                question: "email",
                input: { required: true },
            }),
        envelope: "question",
        body: { question: { required: true } },
        response: { question: DEFAULT },
        note: CANNED_PATH,
    },
    {
        source: ["questions", 3264],
        target: `DELETE /events/${eventRecord.id}/canned_questions/email/`,
        invoke: (client) =>
            client.defaultQuestions.delete({
                event: eventRecord.id,
                question: "email",
            }),
        response: DELETED,
        note: CANNED_PATH,
    },
    {
        source: ["event-capacity", 1326],
        target: `GET /events/${eventRecord.id}/capacity_tier/`,
        invoke: (client) => client.capacity.get({ event: eventRecord.id }),
        response: CAPACITY,
    },
    {
        source: ["event-capacity", 1350],
        target: `POST /events/${eventRecord.id}/capacity_tier/`,
        invoke: (client) =>
            client.capacity.update({
                event: eventRecord.id,
                input: { capacity_total: null },
            }),
        envelope: "capacity_tier",
        body: { capacity_tier: { capacity_total: null } },
        response: CAPACITY,
    },
    {
        source: ["seat-map", 3530],
        target: `GET /organizations/${eventRecord.organization_id}/seatmaps/?venue_id=${VENUE.id}`,
        invoke: (client) =>
            client.seatMaps.list({
                organization: eventRecord.organization_id,
                venue_id: VENUE.id,
            }),
        collection: "seatmaps",
        response: { seatmaps: [SEAT_MAP] },
    },
    {
        source: ["seat-map", 3548],
        target: `POST /events/${eventRecord.id}/seatmaps/`,
        invoke: (client) =>
            client.seatMaps.create({
                event: eventRecord.id,
                input: { source_seatmap_id: "E7-m1" },
            }),
        body: { source_seatmap_id: "E7-m1" },
        response: SEAT_MAP,
    },
    {
        source: ["inventory-tiers", 2496],
        target: `GET /events/${eventRecord.id}/inventory_tiers/`,
        invoke: (client) =>
            client.inventoryTiers.list({ event: eventRecord.id }),
        ...page("inventory_tiers", TIER),
    },
    {
        source: ["inventory-tiers", 2285],
        target: `GET /events/${eventRecord.id}/inventory_tiers/${TIER.id}/`,
        invoke: (client) =>
            client.inventoryTiers.get({
                event: eventRecord.id,
                inventoryTier: TIER.id,
            }),
        response: { inventory_tier: TIER },
    },
    {
        source: ["inventory-tiers", 2309],
        target: `POST /events/${eventRecord.id}/inventory_tiers/`,
        invoke: (client) =>
            client.inventoryTiers.create({
                event: eventRecord.id,
                input: { name: TIER.name },
            }),
        envelope: "inventory_tier",
        body: { inventory_tier: { name: TIER.name } },
        response: {
            inventory_tier: { ...TIER, quantity_sold: 0, ticket_class_ids: [] },
        },
    },
    {
        source: ["inventory-tiers", 2339],
        target: `POST /events/${eventRecord.id}/inventory_tiers/`,
        invoke: (client) =>
            client.inventoryTiers.createMany({
                event: eventRecord.id,
                input: [{ name: "Rear section" }],
            }),
        envelope: "inventory_tiers",
        body: { inventory_tiers: [{ name: "Rear section" }] },
        response: {
            inventory_tiers: [
                {
                    ...TIER,
                    name: "Rear section",
                    quantity_sold: 0,
                    ticket_class_ids: [],
                },
            ],
        },
    },
    {
        source: ["inventory-tiers", 2374],
        target: `POST /events/${eventRecord.id}/inventory_tiers/${TIER.id}/`,
        invoke: (client) =>
            client.inventoryTiers.update({
                event: eventRecord.id,
                inventoryTier: TIER.id,
                input: { sort_order: 1 },
            }),
        envelope: "inventory_tier",
        body: { inventory_tier: { sort_order: 1 } },
        response: { inventory_tier: { ...TIER, sort_order: 1 } },
    },
    {
        source: ["inventory-tiers", 2405],
        target: `POST /events/${eventRecord.id}/inventory_tiers/`,
        invoke: (client) =>
            client.inventoryTiers.updateMany({
                event: eventRecord.id,
                input: [{ id: TIER.id, sort_order: 2 }],
            }),
        envelope: "inventory_tiers",
        body: { inventory_tiers: [{ id: TIER.id, sort_order: 2 }] },
        response: { inventory_tiers: [{ ...TIER, sort_order: 2 }] },
    },
    {
        source: ["inventory-tiers", 2522],
        target: `DELETE /events/${eventRecord.id}/inventory_tiers/${TIER.id}/`,
        invoke: (client) =>
            client.inventoryTiers.delete({
                event: eventRecord.id,
                inventoryTier: TIER.id,
            }),
        response: DELETED,
    },
    {
        source: ["ticket-buyer-settings", 3836],
        target: `GET /events/${eventRecord.id}/ticket_buyer_settings/`,
        invoke: (client) =>
            client.ticketBuyerSettings.get({ event: eventRecord.id }),
        response: SETTINGS,
    },
    {
        source: ["ticket-buyer-settings", 3895],
        target: `POST /events/${eventRecord.id}/ticket_buyer_settings/`,
        invoke: (client) =>
            client.ticketBuyerSettings.update({
                event: eventRecord.id,
                input: { survey_name: "Entry" },
            }),
        envelope: "ticket_buyer_settings",
        body: { ticket_buyer_settings: { survey_name: "Entry" } },
        response: { ...SETTINGS, survey_name: "Entry" },
    },
    {
        source: ["ticket-class", 4143],
        target: `GET /events/${eventRecord.id}/ticket_classes/`,
        invoke: (client) =>
            client.ticketClasses.list({ event: eventRecord.id }),
        ...page("ticket_classes", TICKET),
    },
    {
        source: ["ticket-class", 4030],
        target: `GET /events/${eventRecord.id}/ticket_classes/${TICKET.id}/`,
        invoke: (client) =>
            client.ticketClasses.get({
                event: eventRecord.id,
                ticketClass: TICKET.id,
            }),
        response: TICKET,
    },
    {
        source: ["ticket-class", 4170],
        target: `GET /events/${eventRecord.id}/ticket_classes/for_sale/`,
        invoke: (client) =>
            client.ticketClasses.forSale({ event: eventRecord.id }),
        ...page("ticket_classes", TICKET),
    },
    {
        source: ["ticket-class", 4051],
        target: `POST /events/${eventRecord.id}/ticket_classes/`,
        invoke: (client) =>
            client.ticketClasses.create({
                event: eventRecord.id,
                input: { name: TICKET.name, free: true },
            }),
        envelope: "ticket_class",
        body: { ticket_class: { name: TICKET.name, free: true } },
        response: { ...TICKET, quantity_sold: 0 },
    },
    {
        source: ["ticket-class", 4098],
        target: `POST /events/${eventRecord.id}/ticket_classes/${TICKET.id}/`,
        invoke: (client) =>
            client.ticketClasses.update({
                event: eventRecord.id,
                ticketClass: TICKET.id,
                input: { hidden: true },
            }),
        envelope: "ticket_class",
        body: { ticket_class: { hidden: true } },
        response: { ...TICKET, hidden: true, hidden_currently: true },
    },
    {
        source: ["ticket-group", 4224],
        target: "GET /ticket_groups/1/",
        invoke: (client) => client.ticketGroups.get({ ticketGroup: "1" }),
        response: GROUP,
    },
    {
        source: ["ticket-group", 4298],
        target: `GET /organizations/${eventRecord.organization_id}/ticket_groups/`,
        invoke: (client) =>
            client.ticketGroups.list({
                organization: eventRecord.organization_id,
            }),
        ...page("ticket_groups", GROUP),
    },
    {
        source: ["ticket-group", 4238],
        target: `POST /organizations/${eventRecord.organization_id}/ticket_groups/`,
        invoke: (client) =>
            client.ticketGroups.create({
                organization: eventRecord.organization_id,
                input: { name: "VIP" },
            }),
        envelope: "ticket_group",
        body: { ticket_group: { name: "VIP" } },
        response: GROUP,
    },
    {
        source: ["ticket-group", 4261],
        target: "POST /ticket_groups/3/",
        invoke: (client) =>
            client.ticketGroups.update({
                ticketGroup: "3",
                input: { status: "live" },
            }),
        envelope: "ticket_group",
        body: { ticket_group: { status: "live" } },
        response: { ...GROUP, id: "3" },
    },
    {
        source: ["ticket-group", 4278],
        target: `POST /organizations/${eventRecord.organization_id}/events/${eventRecord.id}/ticket_classes/${TICKET.id}/ticket_groups/`,
        invoke: (client) =>
            client.ticketGroups.setForTicketClass({
                organization: eventRecord.organization_id,
                event: eventRecord.id,
                ticketClass: TICKET.id,
                input: { ticket_group_ids: ["4"] },
            }),
        body: { ticket_group_ids: ["4"] },
        response: null,
    },
    {
        source: ["ticket-group", 4316],
        target: "DELETE /ticket_groups/3/",
        invoke: (client) => client.ticketGroups.delete({ ticketGroup: "3" }),
        response: DELETED,
    },
    {
        source: ["webhooks", 4505],
        target: `GET /organizations/${eventRecord.organization_id}/webhooks/`,
        invoke: (client) =>
            client.webhooks.list({ organization: eventRecord.organization_id }),
        ...page("webhooks", { ...WEBHOOK, id: "1", created: CREATED }),
    },
    {
        source: ["webhooks", 4466],
        target: `POST /organizations/${eventRecord.organization_id}/webhooks/`,
        invoke: (client) =>
            client.webhooks.create({
                organization: eventRecord.organization_id,
                input: WEBHOOK,
            }),
        body: {
            endpoint_url: "https://example.org/hooks",
            actions: "event.created,order.placed",
        },
        response: { ...WEBHOOK, id: "1", created: CREATED },
    },
    {
        source: ["webhooks", 4541],
        target: "DELETE /webhooks/1/",
        invoke: (client) => client.webhooks.delete({ webhook: "1" }),
        response: DELETED,
    },
];
