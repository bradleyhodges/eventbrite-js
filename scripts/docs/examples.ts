import type { ContentInput, EventbriteClient } from "../../src";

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
const USER = { id: "1", first_name: "Taylor", last_name: "Example" };
const ORGANIZATION = { id: "1", name: "Community events", locale: "en_AU" };
const DRAFT = {
    name: { html: "Workshop" },
    currency: "AUD",
    start: { timezone: "Australia/Perth", utc: "2030-03-01T00:00:00Z" },
    end: { timezone: "Australia/Perth", utc: "2030-03-01T02:00:00Z" },
};
const EVENT = {
    ...DRAFT,
    id: "2",
    name: { html: "Workshop", text: "Workshop" },
    start: { ...DRAFT.start, local: "2030-03-01T08:00:00" },
    end: { ...DRAFT.end, local: "2030-03-01T10:00:00" },
    url: "https://example.org/events/2",
    created: CREATED,
    changed: CREATED,
    status: "draft",
    online_event: true,
    organization_id: "1",
};
const SCHEDULE = {
    recurrence_rule: "DTSTART:20300301T000000Z\nRRULE:FREQ=DAILY;COUNT=3",
    occurrence_duration: 3600,
};
const ATTENDEE = {
    id: "3",
    event_id: "2",
    order_id: "3",
    ticket_class_id: "3",
    created: CREATED,
    changed: CREATED,
    checked_in: false,
    cancelled: false,
    refunded: false,
    status: "Attending",
    profile: { first_name: "Taylor" },
};
const TEAM = { id: "4", event_id: "2", name: "A", spots_left: 7 };
const ORDER = {
    id: "3",
    event_id: "2",
    created: CREATED,
    changed: CREATED,
    status: "placed",
};
const VENUE = {
    id: "3",
    name: "Hall",
    address: { address_1: "1 Example St", country: "AU" },
};
const CATEGORY = { id: "1", name: "Music", name_localized: "Music" };
const SUBCATEGORY = { id: "2", name: "Classical" };
const FORMAT = { id: "1", name: "Workshop" };
const PHOTO = { id: "1", url: "https://example.org/photo.jpg" };
const DISCOUNT = {
    type: "public",
    percent_off: "10.00",
    event_id: "2",
} as const;
const PRICE = {
    base_price: "AUD,2500",
    country: "AU",
    scope: { type: "event", identifier: "2" },
} as const;
const MONEY = { currency: "AUD", display: "$25.00", value: 2500 };
const ZERO = { currency: "AUD", display: "$0.00", value: 0 };
const PERIOD = { date: "2026-12-01", date_localized: "1 December 2026" };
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
const CAPACITY = {
    event_id: "2",
    quantity_total: 20,
    quantity_pending: 0,
    quantity_sold: 1,
    capacity_total: 20,
    capacity_pending: 0,
    capacity_sold: 1,
    capacity_is_custom: false,
};
const SEAT_MAP = {
    id: "7",
    event_id: "2",
    venue_id: "3",
    name: "Stalls",
    capacity: 20,
};
const TIER = {
    id: "3",
    event_id: "2",
    name: "A",
    tier: 1,
    quantity_total: 20,
    quantity_sold: 1,
    quantity_pending: 0,
    capacity_total: 20,
};
const SETTINGS = { event_id: "2", survey_name: "Entry" };
const TICKET = { id: "3", event_id: "2", name: "A", free: true };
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
        target: "GET /users/1/",
        invoke: (client) => client.users.get({ user: "1" }),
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
        target: "GET /users/1/organizations/",
        invoke: (client) => client.organizations.list({ user: "1" }),
        variant: "user",
        ...page("organizations", ORGANIZATION),
    },
    {
        source: ["organizations-members", 2969],
        target: "GET /organizations/1/members/",
        invoke: (client) => client.members.list({ organization: "1" }),
        ...page("members", { user_id: "1", user: USER }),
        note: "The Blueprint omits the response schema. The members collection needs a live check.",
    },
    {
        source: ["organization-roles", 2990],
        target: "GET /organizations/1/roles/",
        invoke: (client) => client.roles.list({ organization: "1" }),
        collection: "roles",
        response: {
            roles: [
                {
                    id: "6",
                    organization_id: "1",
                    name: "Owner",
                    description: "Event organiser",
                },
            ],
            pagination: { has_more_items: false },
        },
    },
    {
        source: ["event", 1819],
        target: "GET /events/2/?expand=logo%2Cvenue%2Corganizer",
        invoke: (client) =>
            client.events.get({
                event: "2",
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
        target: "GET /events/2/description/",
        invoke: (client) => client.events.description({ event: "2" }),
        response: { description: "<p>Doors at 7</p>" },
    },
    {
        source: ["event-series", 1593],
        target: "GET /series/3/",
        invoke: (client) => client.events.getSeries({ series: "3" }),
        response: { ...EVENT, id: "3", is_series: true },
    },
    {
        source: ["event", 1966],
        target: "GET /organizations/1/events/?time_filter=current_future&page_size=10",
        invoke: (client) =>
            client.events.list({
                organization: "1",
                time_filter: "current_future",
                limit: 10,
            }),
        variant: "organization",
        ...page("events", EVENT),
    },
    {
        source: ["event", 1933],
        target: "GET /venues/3/events/",
        invoke: (client) => client.events.list({ venue: "3" }),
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
        target: "POST /organizations/1/events/",
        invoke: (client) =>
            client.events.create({ organization: "1", input: DRAFT }),
        envelope: "event",
        body: { event: DRAFT },
        response: EVENT,
    },
    {
        source: ["event", 1878],
        target: "POST /events/2/",
        invoke: (client) =>
            client.events.update({ event: "2", input: { listed: false } }),
        envelope: "event",
        body: { event: { listed: false } },
        response: { ...EVENT, listed: false },
    },
    {
        source: ["event", 2136],
        target: "POST /events/2/copy/",
        invoke: (client) =>
            client.events.copy({ event: "2", input: { name: "Copy" } }),
        body: { name: "Copy" },
        response: { ...EVENT, id: "8", name: { html: "Copy", text: "Copy" } },
    },
    {
        source: ["event-schedule", 1475],
        target: "POST /events/2/schedules/",
        invoke: (client) =>
            client.events.createSchedule({ event: "2", input: SCHEDULE }),
        envelope: "schedule",
        body: { schedule: SCHEDULE },
        response: { ...SCHEDULE, id: "1", created_event_ids: ["8", "9", "10"] },
    },
    {
        source: ["event", 2072],
        target: "POST /events/2/publish/",
        invoke: (client) => client.events.publish({ event: "2" }),
        response: { published: true },
    },
    {
        source: ["event", 2109],
        target: "POST /events/2/unpublish/",
        invoke: (client) => client.events.unpublish({ event: "2" }),
        response: { unpublished: true },
    },
    {
        source: ["event", 2164],
        target: "POST /events/2/cancel/",
        invoke: (client) => client.events.cancel({ event: "2" }),
        response: { canceled: true },
    },
    {
        source: ["event", 2191],
        target: "DELETE /events/2/",
        invoke: (client) => client.events.delete({ event: "2" }),
        response: DELETED,
    },
    {
        source: ["attendee", 897],
        target: "GET /events/2/attendees/3/",
        invoke: (client) => client.attendees.get({ event: "2", attendee: "3" }),
        response: ATTENDEE,
    },
    {
        source: ["attendee", 912],
        target: "GET /events/2/attendees/?changed_since=2026-01-01T00%3A00%3A00Z",
        invoke: (client) =>
            client.attendees.list({
                event: "2",
                changed_since: "2026-01-01T00:00:00Z",
                limit: 50,
            }),
        variant: "event",
        ...page("attendees", ATTENDEE),
    },
    {
        source: ["attendee", 935],
        target: "GET /organizations/1/attendees/",
        invoke: (client) => client.attendees.list({ organization: "1" }),
        variant: "organization",
        ...page("attendees", ATTENDEE),
    },
    {
        source: ["event-teams", 1649],
        target: "GET /events/2/teams/4/attendees/",
        invoke: (client) => client.attendees.list({ event: "2", team: "4" }),
        variant: "team",
        ...page("attendees", ATTENDEE),
    },
    {
        source: ["event-teams", 1613],
        target: "GET /events/2/teams/",
        invoke: (client) => client.teams.list({ event: "2" }),
        ...page("teams", TEAM),
    },
    {
        source: ["event-teams", 1632],
        target: "GET /events/2/teams/4/",
        invoke: (client) => client.teams.get({ event: "2", team: "4" }),
        response: TEAM,
    },
    {
        source: ["event-teams", 1668],
        target: "POST /events/2/teams/create/",
        invoke: (client) =>
            client.teams.create({ event: "2", input: { name: "A" } }),
        body: { public_event_id: "2", name: "A" },
        response: TEAM,
    },
    {
        source: ["event-teams", 1693],
        target: "POST /events/2/teams/4/check_password/",
        invoke: (client) =>
            client.teams.checkPassword({
                event: "2",
                team: "4",
                password: "sample",
            }),
        body: { password: "sample" },
        response: { token: "synthetic" },
    },
    {
        source: ["event-teams", 1713],
        target: "GET /events/2/teams/search/?term=A+%26+B",
        invoke: (client) => client.teams.search({ event: "2", term: "A & B" }),
        ...page("teams", TEAM),
    },
    {
        source: ["order", 2786],
        target: "GET /orders/3/?expand.order=attendees&expand.attendee=event",
        invoke: (client) =>
            client.orders.get({
                order: "3",
                expand: { order: ["attendees"], attendee: "event" },
            }),
        response: { ...ORDER, attendees: [{ ...ATTENDEE, event: EVENT }] },
    },
    {
        source: ["order", 2807],
        target: "GET /organizations/1/orders/",
        invoke: (client) => client.orders.list({ organization: "1" }),
        variant: "organization",
        ...page("orders", ORDER),
    },
    {
        source: ["order", 2865],
        target: "GET /users/1/orders/",
        invoke: (client) => client.orders.list({ user: "1" }),
        variant: "user",
        ...page("orders", ORDER),
    },
    {
        source: ["order", 2832],
        target: "GET /events/2/orders/",
        invoke: (client) => client.orders.list({ event: "2" }),
        variant: "event",
        ...page("orders", ORDER),
    },
    {
        source: ["order", 2891],
        target: "POST /orders/3/refunds/",
        invoke: (client) =>
            client.orders.refund({
                order: "3",
                input: { reason: "duplicate_order" },
            }),
        body: { reason: "duplicate_order" },
        response: null,
        note: "Refunds are restricted to approved organisations. Check the order after an uncertain response.",
    },
    {
        source: ["order", 2939],
        target: "GET /orders/3/get_retention_policy_information/",
        invoke: (client) => client.orders.getRetentionPolicy({ order: "3" }),
        response: {
            refund_retention_policy: "no_retain_fee",
            retain_reasons: [],
            no_retain_reasons: ["duplicate_order"],
        },
    },
    {
        source: ["venue", 4389],
        target: "GET /venues/3/",
        invoke: (client) => client.venues.get({ venue: "3" }),
        response: VENUE,
    },
    {
        source: ["venue", 4441],
        target: "GET /organizations/1/venues/",
        invoke: (client) => client.venues.list({ organization: "1" }),
        ...page("venues", VENUE),
    },
    {
        source: ["venue", 4403],
        target: "POST /organizations/1/venues/",
        invoke: (client) =>
            client.venues.create({
                organization: "1",
                input: { name: "Hall" },
            }),
        envelope: "venue",
        body: { venue: { name: "Hall" } },
        response: VENUE,
    },
    {
        source: ["venue", 4422],
        target: "POST /venues/3/",
        invoke: (client) =>
            client.venues.update({ venue: "3", input: { capacity: 30 } }),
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
        target: "GET /categories/1/",
        invoke: (client) => client.categories.get({ category: "1" }),
        response: { category: CATEGORY },
    },
    {
        source: ["categories", 1072],
        target: "GET /subcategories/",
        invoke: (client) => client.subcategories.list(),
        ...page("subcategories", SUBCATEGORY),
    },
    {
        source: ["categories", 1043],
        target: "GET /subcategories/2/",
        invoke: (client) => client.subcategories.get({ subcategory: "2" }),
        response: { subcategory: SUBCATEGORY },
    },
    {
        source: ["formats", 2240],
        target: "GET /formats/",
        invoke: (client) => client.formats.list(),
        ...page("formats", FORMAT),
    },
    {
        source: ["formats", 2227],
        target: "GET /formats/1/",
        invoke: (client) => client.formats.get({ format: "1" }),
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
        target: "GET /organizations/1/discounts/?scope=event&event_id=2",
        invoke: (client) =>
            client.discounts.list({
                organization: "1",
                scope: "event",
                event_id: "2",
            }),
        ...page("discounts", { ...DISCOUNT, id: "3" }),
    },
    {
        source: ["discount", 1167],
        target: "POST /organizations/1/discounts/",
        invoke: (client) =>
            client.discounts.create({ organization: "1", input: DISCOUNT }),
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
        target: "GET /balance/1/events/2/",
        invoke: (client) =>
            client.balance.get({ organization: "1", event: "2" }),
        response: {
            balance: {
                organization_id: "1",
                event_id: "2",
                currency: "AUD",
                value: 2500,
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
        note: "The SDK retains the observed trailing slash and supports flat paging metadata. Verify against the provider.",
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
        target: "GET /reports/sales/?event_ids=2%2C3",
        invoke: (client) => client.reports.sales({ event_ids: ["2", "3"] }),
        response: {
            timezone: "Australia/Perth",
            event_ids: ["2", "3"],
            data: [
                {
                    ...PERIOD,
                    totals: {
                        currency: "AUD",
                        gross: 2500,
                        net: 2500,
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
        target: "GET /reports/attendees/?event_ids=2",
        invoke: (client) => client.reports.attendees({ event_ids: ["2"] }),
        response: {
            timezone: "Australia/Perth",
            event_ids: ["2"],
            data: [{ ...PERIOD, totals: { num_attendees: 1, num_orders: 1 } }],
        },
    },
    {
        source: ["display-settings", 1288],
        target: "GET /events/2/display_settings/",
        invoke: (client) => client.displaySettings.get({ event: "2" }),
        response: { show_map: true },
    },
    {
        source: ["display-settings", 1302],
        target: "POST /events/2/display_settings/",
        invoke: (client) =>
            client.displaySettings.update({
                event: "2",
                input: { show_map: false },
            }),
        envelope: "display_settings",
        body: { display_settings: { show_map: false } },
        response: { show_map: false },
    },
    {
        source: ["structured-content", 3612],
        target: "GET /events/2/structured_content/",
        invoke: (client) => client.structuredContent.published({ event: "2" }),
        response: PAGE,
    },
    {
        source: ["structured-content", 3639],
        target: "GET /events/2/structured_content/edit/",
        invoke: (client) => client.structuredContent.working({ event: "2" }),
        response: PAGE,
    },
    {
        source: ["structured-content", 3667],
        target: "POST /events/2/structured_content/3/",
        invoke: (client) =>
            client.structuredContent.set({
                event: "2",
                version: 3,
                input: CONTENT,
            }),
        body: CONTENT,
        response: PAGE,
    },
    {
        source: ["texts-overrides", 3752],
        target: "GET /organizations/1/text_overrides/?text_codes=event_cancelled",
        invoke: (client) =>
            client.textOverrides.get({
                organization: "1",
                text_codes: ["event_cancelled"],
            }),
        response: OVERRIDE,
    },
    {
        source: ["texts-overrides", 3786],
        target: "POST /organizations/1/text_overrides/",
        invoke: (client) =>
            client.textOverrides.create({
                organization: "1",
                input: { strings: [TEXT] },
            }),
        body: { strings: [TEXT] },
        response: OVERRIDE,
    },
    {
        source: ["questions", 3283],
        target: "GET /events/2/questions/",
        invoke: (client) => client.questions.list({ event: "2" }),
        ...page("questions", CUSTOM),
    },
    {
        source: ["questions", 3328],
        target: "GET /events/2/questions/3/",
        invoke: (client) => client.questions.get({ event: "2", question: "3" }),
        response: CUSTOM,
    },
    {
        source: ["questions", 3303],
        target: "POST /events/2/questions/",
        invoke: (client) =>
            client.questions.create({ event: "2", input: QUESTION }),
        envelope: "question",
        body: { question: QUESTION },
        response: CUSTOM,
    },
    {
        source: ["questions", 3346],
        target: "DELETE /events/2/questions/3/",
        invoke: (client) =>
            client.questions.delete({ event: "2", question: "3" }),
        response: DELETED,
    },
    {
        source: ["questions", 3181],
        target: "GET /events/2/canned_questions/?include_all=true",
        invoke: (client) =>
            client.defaultQuestions.list({ event: "2", include_all: true }),
        ...page("questions", DEFAULT),
    },
    {
        source: ["questions", 3197],
        target: "GET /events/2/canned_questions/email/",
        invoke: (client) =>
            client.defaultQuestions.get({ event: "2", question: "email" }),
        response: { question: DEFAULT },
        note: CANNED_PATH,
    },
    {
        source: ["questions", 3216],
        target: "POST /events/2/canned_questions/",
        invoke: (client) =>
            client.defaultQuestions.create({
                event: "2",
                input: { canned_type: "email" },
            }),
        envelope: "question",
        body: { question: { canned_type: "email" } },
        response: DEFAULT,
    },
    {
        source: ["questions", 3239],
        target: "POST /events/2/canned_questions/email/",
        invoke: (client) =>
            client.defaultQuestions.update({
                event: "2",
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
        target: "DELETE /events/2/canned_questions/email/",
        invoke: (client) =>
            client.defaultQuestions.delete({ event: "2", question: "email" }),
        response: DELETED,
        note: CANNED_PATH,
    },
    {
        source: ["event-capacity", 1326],
        target: "GET /events/2/capacity_tier/",
        invoke: (client) => client.capacity.get({ event: "2" }),
        response: CAPACITY,
    },
    {
        source: ["event-capacity", 1350],
        target: "POST /events/2/capacity_tier/",
        invoke: (client) =>
            client.capacity.update({
                event: "2",
                input: { capacity_total: null },
            }),
        envelope: "capacity_tier",
        body: { capacity_tier: { capacity_total: null } },
        response: CAPACITY,
    },
    {
        source: ["seat-map", 3530],
        target: "GET /organizations/1/seatmaps/",
        invoke: (client) => client.seatMaps.list({ organization: "1" }),
        collection: "seatmaps",
        response: { seatmaps: [SEAT_MAP] },
    },
    {
        source: ["seat-map", 3548],
        target: "POST /events/2/seatmaps/",
        invoke: (client) =>
            client.seatMaps.create({
                event: "2",
                input: { source_seatmap_id: "E7-m1" },
            }),
        body: { source_seatmap_id: "E7-m1" },
        response: SEAT_MAP,
    },
    {
        source: ["inventory-tiers", 2496],
        target: "GET /events/2/inventory_tiers/",
        invoke: (client) => client.inventoryTiers.list({ event: "2" }),
        ...page("inventory_tiers", TIER),
    },
    {
        source: ["inventory-tiers", 2285],
        target: "GET /events/2/inventory_tiers/3/",
        invoke: (client) =>
            client.inventoryTiers.get({ event: "2", inventoryTier: "3" }),
        response: { inventory_tier: TIER },
    },
    {
        source: ["inventory-tiers", 2309],
        target: "POST /events/2/inventory_tiers/",
        invoke: (client) =>
            client.inventoryTiers.create({ event: "2", input: { name: "A" } }),
        envelope: "inventory_tier",
        body: { inventory_tier: { name: "A" } },
        response: { inventory_tier: TIER },
    },
    {
        source: ["inventory-tiers", 2339],
        target: "POST /events/2/inventory_tiers/",
        invoke: (client) =>
            client.inventoryTiers.createMany({
                event: "2",
                input: [{ name: "B" }],
            }),
        envelope: "inventory_tiers",
        body: { inventory_tiers: [{ name: "B" }] },
        response: { inventory_tiers: [{ ...TIER, name: "B" }] },
    },
    {
        source: ["inventory-tiers", 2374],
        target: "POST /events/2/inventory_tiers/3/",
        invoke: (client) =>
            client.inventoryTiers.update({
                event: "2",
                inventoryTier: "3",
                input: { sort_order: 1 },
            }),
        envelope: "inventory_tier",
        body: { inventory_tier: { sort_order: 1 } },
        response: { inventory_tier: { ...TIER, sort_order: 1 } },
    },
    {
        source: ["inventory-tiers", 2405],
        target: "POST /events/2/inventory_tiers/",
        invoke: (client) =>
            client.inventoryTiers.updateMany({
                event: "2",
                input: [{ id: "3", sort_order: 2 }],
            }),
        envelope: "inventory_tiers",
        body: { inventory_tiers: [{ id: "3", sort_order: 2 }] },
        response: { inventory_tiers: [{ ...TIER, sort_order: 2 }] },
    },
    {
        source: ["inventory-tiers", 2522],
        target: "DELETE /events/2/inventory_tiers/3/",
        invoke: (client) =>
            client.inventoryTiers.delete({ event: "2", inventoryTier: "3" }),
        response: DELETED,
    },
    {
        source: ["ticket-buyer-settings", 3836],
        target: "GET /events/2/ticket_buyer_settings/",
        invoke: (client) => client.ticketBuyerSettings.get({ event: "2" }),
        response: SETTINGS,
    },
    {
        source: ["ticket-buyer-settings", 3895],
        target: "POST /events/2/ticket_buyer_settings/",
        invoke: (client) =>
            client.ticketBuyerSettings.update({
                event: "2",
                input: { survey_name: "Entry" },
            }),
        envelope: "ticket_buyer_settings",
        body: { ticket_buyer_settings: { survey_name: "Entry" } },
        response: SETTINGS,
    },
    {
        source: ["ticket-class", 4143],
        target: "GET /events/2/ticket_classes/",
        invoke: (client) => client.ticketClasses.list({ event: "2" }),
        ...page("ticket_classes", TICKET),
    },
    {
        source: ["ticket-class", 4030],
        target: "GET /events/2/ticket_classes/3/",
        invoke: (client) =>
            client.ticketClasses.get({ event: "2", ticketClass: "3" }),
        response: TICKET,
    },
    {
        source: ["ticket-class", 4170],
        target: "GET /events/2/ticket_classes/for_sale/",
        invoke: (client) => client.ticketClasses.forSale({ event: "2" }),
        ...page("ticket_classes", TICKET),
    },
    {
        source: ["ticket-class", 4051],
        target: "POST /events/2/ticket_classes/",
        invoke: (client) =>
            client.ticketClasses.create({
                event: "2",
                input: { name: "A", free: true },
            }),
        envelope: "ticket_class",
        body: { ticket_class: { name: "A", free: true } },
        response: TICKET,
    },
    {
        source: ["ticket-class", 4098],
        target: "POST /events/2/ticket_classes/3/",
        invoke: (client) =>
            client.ticketClasses.update({
                event: "2",
                ticketClass: "3",
                input: { hidden: true },
            }),
        envelope: "ticket_class",
        body: { ticket_class: { hidden: true } },
        response: { ...TICKET, hidden: true },
    },
    {
        source: ["ticket-group", 4224],
        target: "GET /ticket_groups/1/",
        invoke: (client) => client.ticketGroups.get({ ticketGroup: "1" }),
        response: GROUP,
    },
    {
        source: ["ticket-group", 4298],
        target: "GET /organizations/1/ticket_groups/",
        invoke: (client) => client.ticketGroups.list({ organization: "1" }),
        ...page("ticket_groups", GROUP),
    },
    {
        source: ["ticket-group", 4238],
        target: "POST /organizations/1/ticket_groups/",
        invoke: (client) =>
            client.ticketGroups.create({
                organization: "1",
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
        target: "POST /organizations/1/events/2/ticket_classes/3/ticket_groups/",
        invoke: (client) =>
            client.ticketGroups.setForTicketClass({
                organization: "1",
                event: "2",
                ticketClass: "3",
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
        target: "GET /organizations/1/webhooks/",
        invoke: (client) => client.webhooks.list({ organization: "1" }),
        ...page("webhooks", { ...WEBHOOK, id: "1", created: CREATED }),
    },
    {
        source: ["webhooks", 4466],
        target: "POST /organizations/1/webhooks/",
        invoke: (client) =>
            client.webhooks.create({ organization: "1", input: WEBHOOK }),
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
