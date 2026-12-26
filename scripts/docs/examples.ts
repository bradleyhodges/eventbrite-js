import type { ContentInput, EventbriteClient } from "../../src";
import {
    attendee as ATTENDEE,
    event as eventRecord,
    order as ORDER,
    samples,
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
    listed: false,
    shareable: false,
    online_event: true,
    start: { timezone: "Australia/Perth", utc: "2030-03-01T00:00:00Z" },
    end: { timezone: "Australia/Perth", utc: "2030-03-01T02:00:00Z" },
};
const EVENT = samples["events.create"];
const SERIES = samples["events.getSeries"];
const SCHEDULE = {
    recurrence_rule: "DTSTART:20270301T000000Z\r\nRRULE:FREQ=DAILY;COUNT=2",
    occurrence_duration: 7200,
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
const PHOTO = samples["media.completeUpload"];
const UPLOAD_TOKEN = samples["media.prepareUpload"].upload_token;
const TEST_VENUE = {
    name: "Workshop Test Venue",
    address: {
        city: "Perth",
        region: "WA",
        postal_code: "6000",
        country: "AU",
    },
};
const CREATED_VENUE = samples["venues.create"];
const DISCOUNT = {
    type: "coded",
    code: "WORKSHOP10",
    percent_off: "10.00",
    quantity_available: 1,
    event_id: EVENT.id,
} as const;
const PRICE = {
    base_price: "AUD,2500",
    country: "AU",
    scope: { type: "event", identifier: eventRecord.id },
} as const;
const PERIOD = {
    date: "2026-12-19T16:00:00Z",
    date_localized: "2026-12-20T00:00:00",
};
const CONTENT: ContentInput = {
    modules: [{ type: "text", data: { body: { text: "Doors at 7" } } }],
    publish: false,
};
const TEXT = {
    text_code: "event_cancelled",
    message: "Event cancelled",
} as const;
const TEXT_SCOPE = { locale: "en_AU", event_id: EVENT.id };
const QUESTION = {
    question: { html: "Which session?" },
    respondent: "attendee",
    type: "text",
} as const;
const CUSTOM = samples["questions.create"];
const DEFAULT = {
    id: "email",
    type: "email",
    required: true,
    question: { text: "Email", html: "Email" },
};
const SEAT_MAP = samples["seatMaps.list"].seatmaps[0];
if (!SEAT_MAP) throw new Error("Missing seat map example");
const GROUP = samples["ticketGroups.create"];
const NEW_TICKET = samples["ticketClasses.create"];
const NEW_TIER = samples["inventoryTiers.create"].inventory_tier;
const SECOND_TIER = samples["inventoryTiers.updateMany"].inventory_tiers[0];
if (!SECOND_TIER) throw new Error("Missing bulk tier example");
const PROMOTION = samples["discounts.create"];
const CHANGED_SINCE = "2026-12-20T06:30:00Z";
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
        response: samples["users.me"],
    },
    {
        source: ["user", 4342],
        target: `GET /users/${USER.id}/`,
        invoke: (client) => client.users.get({ user: USER.id }),
        response: samples["users.get"],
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
        response: samples["events.get"],
    },
    {
        source: ["event-description", 1430],
        target: `GET /events/${eventRecord.id}/description/`,
        invoke: (client) =>
            client.events.description({ event: eventRecord.id }),
        response: samples["events.description"],
    },
    {
        source: ["event-series", 1593],
        target: `GET /series/${SERIES.id}/`,
        invoke: (client) => client.events.getSeries({ series: SERIES.id }),
        response: samples["events.getSeries"],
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
        target: `GET /series/${SERIES.id}/events/`,
        invoke: (client) => client.events.list({ series: SERIES.id }),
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
        response: samples["events.create"],
    },
    {
        source: ["event", 1878],
        target: `POST /events/${EVENT.id}/`,
        invoke: (client) =>
            client.events.update({
                event: EVENT.id,
                input: { show_remaining: true },
            }),
        envelope: "event",
        body: { event: { show_remaining: true } },
        response: samples["events.update"],
    },
    {
        source: ["event", 2136],
        target: `POST /events/${EVENT.id}/copy/`,
        invoke: (client) =>
            client.events.copy({
                event: EVENT.id,
                input: { name: "Robotics workshop copy" },
            }),
        body: { name: "Robotics workshop copy" },
        response: samples["events.copy"],
    },
    {
        source: ["event-schedule", 1475],
        target: `POST /events/${SERIES.id}/schedules/`,
        invoke: (client) =>
            client.events.createSchedule({
                event: SERIES.id,
                input: SCHEDULE,
            }),
        envelope: "schedule",
        body: { schedule: SCHEDULE },
        response: samples["events.createSchedule"],
    },
    {
        source: ["event", 2072],
        target: `POST /events/${EVENT.id}/publish/`,
        invoke: (client) => client.events.publish({ event: EVENT.id }),
        response: samples["events.publish"],
    },
    {
        source: ["event", 2109],
        target: `POST /events/${EVENT.id}/unpublish/`,
        invoke: (client) => client.events.unpublish({ event: EVENT.id }),
        response: samples["events.unpublish"],
    },
    {
        source: ["event", 2164],
        target: `POST /events/${EVENT.id}/cancel/`,
        invoke: (client) => client.events.cancel({ event: EVENT.id }),
        response: samples["events.cancel"],
    },
    {
        source: ["event", 2191],
        target: `DELETE /events/${EVENT.id}/`,
        invoke: (client) => client.events.delete({ event: EVENT.id }),
        response: samples["events.delete"],
    },
    {
        source: ["attendee", 897],
        target: `GET /events/${eventRecord.id}/attendees/${ATTENDEE.id}/`,
        invoke: (client) =>
            client.attendees.get({
                event: eventRecord.id,
                attendee: ATTENDEE.id,
            }),
        response: samples["attendees.get"],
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
        target: `GET /organizations/${eventRecord.organization_id}/attendees/?changed_since=2026-12-20T06%3A30%3A00Z`,
        invoke: (client) =>
            client.attendees.list({
                changed_since: CHANGED_SINCE,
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
        note: "The public API returned HTTP 404 for the team path on the test event. Use the event attendees endpoint to list registrations.",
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
        target: `POST /events/${EVENT.id}/teams/create/`,
        invoke: (client) =>
            client.teams.create({
                event: EVENT.id,
                input: { name: TEAM.name },
            }),
        body: { public_event_id: EVENT.id, name: TEAM.name },
        response: {
            id: TEAM.id,
            name: TEAM.name,
            spots_left: TEAM.spots_left,
            token: "synthetic",
        },
        note: "The public API returned HTTP 404 when creating a team on a test draft.",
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
        ...page("teams", {
            id: TEAM.id,
            name: TEAM.name,
            token: false,
            has_password: true,
            is_full: false,
            logo: false,
            spots_left: TEAM.spots_left,
            is_team_member: false,
        }),
        note: "The public API returned HTTP 404 for the search path on the test event.",
    },
    {
        source: ["order", 2786],
        target: `GET /orders/${ORDER.id}/?expand=attendees`,
        invoke: (client) =>
            client.orders.get({
                order: ORDER.id,
                expand: ["attendees"],
            }),
        response: samples["orders.get"],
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
        target: `GET /organizations/${eventRecord.organization_id}/orders/?changed_since=2026-12-20T06%3A30%3A00Z`,
        invoke: (client) =>
            client.orders.list({
                changed_since: CHANGED_SINCE,
                organization: eventRecord.organization_id,
            }),
        variant: "organization",
        ...page("orders", ORDER),
    },
    {
        source: ["order", 2865],
        target: `GET /users/me/orders/?changed_since=2026-12-20T06%3A30%3A00Z`,
        invoke: (client) =>
            client.orders.list({ user: "me", changed_since: CHANGED_SINCE }),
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
        response: samples["orders.getRetentionPolicy"],
    },
    {
        source: ["venue", 4389],
        target: `GET /venues/${VENUE.id}/`,
        invoke: (client) => client.venues.get({ venue: VENUE.id }),
        response: samples["venues.get"],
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
                input: TEST_VENUE,
            }),
        envelope: "venue",
        body: { venue: TEST_VENUE },
        response: samples["venues.create"],
    },
    {
        source: ["venue", 4422],
        target: `POST /venues/${CREATED_VENUE.id}/`,
        invoke: (client) =>
            client.venues.update({
                venue: CREATED_VENUE.id,
                input: { ...TEST_VENUE, capacity: 30 },
            }),
        envelope: "venue",
        body: { venue: { ...TEST_VENUE, capacity: 30 } },
        response: samples["venues.update"],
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
        response: samples["categories.get"],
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
        response: samples["subcategories.get"],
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
        response: samples["formats.get"],
    },
    {
        source: ["media", 2562],
        target: `GET /media/${PHOTO.id}/?width=640`,
        invoke: (client) => client.media.get({ media: PHOTO.id, width: 640 }),
        response: samples["media.get"],
    },
    {
        source: ["media", 2602],
        target: "GET /media/upload/?type=image-event-logo",
        invoke: (client) =>
            client.media.prepareUpload({ type: "image-event-logo" }),
        response: samples["media.prepareUpload"],
    },
    {
        source: ["media", 2579],
        target: "POST /media/upload/",
        invoke: (client) =>
            client.media.completeUpload({ upload_token: UPLOAD_TOKEN }),
        body: { upload_token: UPLOAD_TOKEN },
        response: PHOTO,
    },
    {
        source: ["discount", 1153],
        target: `GET /discounts/${PROMOTION.id}/`,
        invoke: (client) => client.discounts.get({ discount: PROMOTION.id }),
        response: samples["discounts.get"],
    },
    {
        source: ["discount", 1209],
        target: `GET /organizations/${eventRecord.organization_id}/discounts/?scope=event&event_id=${EVENT.id}`,
        invoke: (client) =>
            client.discounts.list({
                organization: eventRecord.organization_id,
                scope: "event",
                event_id: EVENT.id,
            }),
        ...page("discounts", PROMOTION),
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
        response: samples["discounts.create"],
    },
    {
        source: ["discount", 1187],
        target: `POST /discounts/${PROMOTION.id}/`,
        invoke: (client) =>
            client.discounts.update({
                discount: PROMOTION.id,
                input: { percent_off: "15.00" },
            }),
        envelope: "discount",
        body: { discount: { percent_off: "15.00" } },
        response: samples["discounts.update"],
    },
    {
        source: ["discount", 1258],
        target: `DELETE /discounts/${PROMOTION.id}/`,
        invoke: (client) => client.discounts.delete({ discount: PROMOTION.id }),
        response: samples["discounts.delete"],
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
        note: "The public v3 host returned HTTP 404 with the IDs in the path, in the query or both. Confirm access with Eventbrite. A sales report does not show the remaining payout balance.",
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
        response: samples["pricing.calculate"],
    },
    {
        source: ["reports", 3382],
        target: `GET /organizations/${eventRecord.organization_id}/reports/sales/?event_ids=${eventRecord.id}&group_by=currency`,
        invoke: (client) =>
            client.reports.sales({
                organization: eventRecord.organization_id,
                event_ids: [eventRecord.id],
                group_by: "currency",
            }),
        variant: "organization",
        response: samples["reports.sales.organization"],
        note: "Eventbrite lists the legacy user path in its reference. The organisation path returned HTTP 200 with the same event selection.",
    },
    {
        source: ["reports", 3382],
        target: `GET /reports/sales/?event_ids=${eventRecord.id}`,
        note: "The test account returned HTTP 403. Use the organisation sales report instead.",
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
        target: `GET /organizations/${eventRecord.organization_id}/reports/attendees/?event_ids=${eventRecord.id}&group_by=event&date_facet=day&timezone=Australia%2FPerth`,
        invoke: (client) =>
            client.reports.attendees({
                organization: eventRecord.organization_id,
                event_ids: [eventRecord.id],
                group_by: "event",
                date_facet: "day",
                timezone: "Australia/Perth",
            }),
        variant: "organization",
        response: samples["reports.attendees.organization"],
        note: "Eventbrite lists the legacy user path in its reference. The organisation path returned HTTP 200 with the same event selection.",
    },
    {
        source: ["reports", 3446],
        target: `GET /reports/attendees/?event_ids=${eventRecord.id}`,
        note: "The test account returned HTTP 403. Use the organisation attendance report instead.",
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
        response: samples["displaySettings.get"],
    },
    {
        source: ["display-settings", 1302],
        target: `POST /events/${EVENT.id}/display_settings/`,
        invoke: (client) =>
            client.displaySettings.update({
                event: EVENT.id,
                input: { show_map: false },
            }),
        envelope: "display_settings",
        body: { display_settings: { show_map: false } },
        response: samples["displaySettings.update"],
    },
    {
        source: ["structured-content", 3612],
        target: `GET /events/${eventRecord.id}/structured_content/`,
        invoke: (client) =>
            client.structuredContent.published({ event: eventRecord.id }),
        response: samples["structuredContent.published"],
    },
    {
        source: ["structured-content", 3639],
        target: `GET /events/${eventRecord.id}/structured_content/edit/`,
        invoke: (client) =>
            client.structuredContent.working({ event: eventRecord.id }),
        response: samples["structuredContent.working"],
    },
    {
        source: ["structured-content", 3667],
        target: `POST /events/${EVENT.id}/structured_content/1/`,
        invoke: (client) =>
            client.structuredContent.set({
                event: EVENT.id,
                version: 1,
                input: CONTENT,
            }),
        body: CONTENT,
        response: samples["structuredContent.set"],
    },
    {
        source: ["texts-overrides", 3752],
        target: `GET /organizations/${eventRecord.organization_id}/text_overrides/?text_codes=event_cancelled&locale=en_AU&event_id=${EVENT.id}`,
        invoke: (client) =>
            client.textOverrides.get({
                organization: eventRecord.organization_id,
                text_codes: ["event_cancelled"],
                ...TEXT_SCOPE,
            }),
        response: samples["textOverrides.get"],
    },
    {
        source: ["texts-overrides", 3786],
        target: `POST /organizations/${eventRecord.organization_id}/text_overrides/`,
        invoke: (client) =>
            client.textOverrides.create({
                organization: eventRecord.organization_id,
                input: { ...TEXT_SCOPE, strings: [TEXT] },
            }),
        body: { ...TEXT_SCOPE, strings: [TEXT] },
        response: samples["textOverrides.create"],
    },
    {
        source: ["questions", 3283],
        target: `GET /events/${EVENT.id}/questions/`,
        invoke: (client) => client.questions.list({ event: EVENT.id }),
        ...page("questions", CUSTOM),
    },
    {
        source: ["questions", 3328],
        target: `GET /events/${EVENT.id}/questions/${CUSTOM.id}/`,
        invoke: (client) =>
            client.questions.get({ event: EVENT.id, question: CUSTOM.id }),
        response: samples["questions.get"],
    },
    {
        source: ["questions", 3303],
        target: `POST /events/${EVENT.id}/questions/`,
        invoke: (client) =>
            client.questions.create({ event: EVENT.id, input: QUESTION }),
        envelope: "question",
        body: { question: QUESTION },
        response: samples["questions.create"],
    },
    {
        source: ["questions", 3346],
        target: `DELETE /events/${EVENT.id}/questions/${CUSTOM.id}/`,
        invoke: (client) =>
            client.questions.delete({ event: EVENT.id, question: CUSTOM.id }),
        response: samples["questions.delete"],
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
        response: samples["defaultQuestions.get"],
    },
    {
        source: ["questions", 3216],
        target: `POST /events/${EVENT.id}/canned_questions/`,
        invoke: (client) =>
            client.defaultQuestions.create({
                event: EVENT.id,
                input: { canned_type: "company", required: false },
            }),
        envelope: "question",
        body: { question: { canned_type: "company", required: false } },
        response: samples["defaultQuestions.create"],
    },
    {
        source: ["questions", 3239],
        target: `POST /events/${EVENT.id}/canned_questions/company/`,
        invoke: (client) =>
            client.defaultQuestions.update({
                event: EVENT.id,
                question: "company",
                input: { required: true },
            }),
        envelope: "question",
        body: { question: { required: true } },
        response: samples["defaultQuestions.update"],
    },
    {
        source: ["questions", 3264],
        target: `DELETE /events/${EVENT.id}/canned_questions/company/`,
        invoke: (client) =>
            client.defaultQuestions.delete({
                event: EVENT.id,
                question: "company",
            }),
        response: samples["defaultQuestions.delete"],
    },
    {
        source: ["event-capacity", 1326],
        target: `GET /events/${eventRecord.id}/capacity_tier/`,
        invoke: (client) => client.capacity.get({ event: eventRecord.id }),
        response: samples["capacity.get"],
    },
    {
        source: ["event-capacity", 1350],
        target: `POST /events/${EVENT.id}/capacity_tier/`,
        invoke: (client) =>
            client.capacity.update({
                event: EVENT.id,
                input: { capacity_total: 50 },
            }),
        envelope: "capacity_tier",
        body: { capacity_tier: { capacity_total: 50 } },
        response: samples["capacity.update"],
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
        response: samples["seatMaps.list"],
    },
    {
        source: ["seat-map", 3548],
        target: `POST /events/${EVENT.id}/seatmaps/`,
        invoke: (client) =>
            client.seatMaps.create({
                event: EVENT.id,
                input: { source_seatmap_id: SEAT_MAP.id },
            }),
        body: { source_seatmap_id: SEAT_MAP.id },
        response: samples["seatMaps.create"],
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
        response: samples["inventoryTiers.get"],
    },
    {
        source: ["inventory-tiers", 2309],
        target: `POST /events/${EVENT.id}/inventory_tiers/`,
        invoke: (client) =>
            client.inventoryTiers.create({
                event: EVENT.id,
                input: {
                    name: NEW_TIER.name,
                    quantity_total: 20,
                    count_against_event_capacity: false,
                },
            }),
        envelope: "inventory_tier",
        body: {
            inventory_tier: {
                name: NEW_TIER.name,
                quantity_total: 20,
                count_against_event_capacity: false,
            },
        },
        response: samples["inventoryTiers.create"],
    },
    {
        source: ["inventory-tiers", 2339],
        target: `POST /events/${EVENT.id}/inventory_tiers/`,
        invoke: (client) =>
            client.inventoryTiers.createMany({
                event: EVENT.id,
                input: [
                    {
                        name: SECOND_TIER.name,
                        quantity_total: 30,
                        count_against_event_capacity: false,
                    },
                ],
            }),
        envelope: "inventory_tiers",
        body: {
            inventory_tiers: [
                {
                    name: SECOND_TIER.name,
                    quantity_total: 30,
                    count_against_event_capacity: false,
                },
            ],
        },
        response: samples["inventoryTiers.createMany"],
    },
    {
        source: ["inventory-tiers", 2374],
        target: `POST /events/${EVENT.id}/inventory_tiers/${NEW_TIER.id}/`,
        invoke: (client) =>
            client.inventoryTiers.update({
                event: EVENT.id,
                inventoryTier: NEW_TIER.id,
                input: { sort_order: 1 },
            }),
        envelope: "inventory_tier",
        body: { inventory_tier: { sort_order: 1 } },
        response: samples["inventoryTiers.update"],
    },
    {
        source: ["inventory-tiers", 2405],
        target: `POST /events/${EVENT.id}/inventory_tiers/`,
        invoke: (client) =>
            client.inventoryTiers.updateMany({
                event: EVENT.id,
                input: [{ id: SECOND_TIER.id, sort_order: 2 }],
            }),
        envelope: "inventory_tiers",
        body: { inventory_tiers: [{ id: SECOND_TIER.id, sort_order: 2 }] },
        response: samples["inventoryTiers.updateMany"],
    },
    {
        source: ["inventory-tiers", 2522],
        target: `DELETE /events/${EVENT.id}/inventory_tiers/${NEW_TIER.id}/`,
        invoke: (client) =>
            client.inventoryTiers.delete({
                event: EVENT.id,
                inventoryTier: NEW_TIER.id,
            }),
        response: samples["inventoryTiers.delete"],
    },
    {
        source: ["ticket-buyer-settings", 3836],
        target: `GET /events/${eventRecord.id}/ticket_buyer_settings/`,
        invoke: (client) =>
            client.ticketBuyerSettings.get({ event: eventRecord.id }),
        response: samples["ticketBuyerSettings.get"],
    },
    {
        source: ["ticket-buyer-settings", 3895],
        target: `POST /events/${EVENT.id}/ticket_buyer_settings/`,
        invoke: (client) =>
            client.ticketBuyerSettings.update({
                event: EVENT.id,
                input: { survey_name: "Workshop survey" },
            }),
        envelope: "ticket_buyer_settings",
        body: { ticket_buyer_settings: { survey_name: "Workshop survey" } },
        response: samples["ticketBuyerSettings.update"],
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
        response: samples["ticketClasses.get"],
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
        target: `POST /events/${EVENT.id}/ticket_classes/`,
        invoke: (client) =>
            client.ticketClasses.create({
                event: EVENT.id,
                input: {
                    name: NEW_TICKET.name,
                    free: true,
                    quantity_total: 50,
                },
            }),
        envelope: "ticket_class",
        body: {
            ticket_class: {
                name: NEW_TICKET.name,
                free: true,
                quantity_total: 50,
            },
        },
        response: samples["ticketClasses.create"],
    },
    {
        source: ["ticket-class", 4098],
        target: `POST /events/${EVENT.id}/ticket_classes/${NEW_TICKET.id}/`,
        invoke: (client) =>
            client.ticketClasses.update({
                event: EVENT.id,
                ticketClass: NEW_TICKET.id,
                input: { hidden: true },
            }),
        envelope: "ticket_class",
        body: { ticket_class: { hidden: true } },
        response: samples["ticketClasses.update"],
    },
    {
        source: ["ticket-group", 4224],
        target: `GET /ticket_groups/${GROUP.id}/`,
        invoke: (client) => client.ticketGroups.get({ ticketGroup: GROUP.id }),
        response: samples["ticketGroups.get"],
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
                input: { name: GROUP.name },
            }),
        envelope: "ticket_group",
        body: { ticket_group: { name: GROUP.name } },
        response: samples["ticketGroups.create"],
    },
    {
        source: ["ticket-group", 4261],
        target: `POST /ticket_groups/${GROUP.id}/`,
        invoke: (client) =>
            client.ticketGroups.update({
                ticketGroup: GROUP.id,
                input: { status: "live" },
            }),
        envelope: "ticket_group",
        body: { ticket_group: { status: "live" } },
        response: samples["ticketGroups.update"],
    },
    {
        source: ["ticket-group", 4278],
        target: `POST /organizations/${eventRecord.organization_id}/events/${EVENT.id}/ticket_classes/${NEW_TICKET.id}/ticket_groups/`,
        invoke: (client) =>
            client.ticketGroups.setForTicketClass({
                organization: eventRecord.organization_id,
                event: EVENT.id,
                ticketClass: NEW_TICKET.id,
                input: { ticket_group_ids: [GROUP.id] },
            }),
        body: { ticket_group_ids: [GROUP.id] },
        response: samples["ticketGroups.setForTicketClass"],
    },
    {
        source: ["ticket-group", 4316],
        target: `DELETE /ticket_groups/${GROUP.id}/`,
        invoke: (client) =>
            client.ticketGroups.delete({ ticketGroup: GROUP.id }),
        response: samples["ticketGroups.delete"],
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
