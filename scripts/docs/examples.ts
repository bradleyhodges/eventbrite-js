import type { EventInput, Sdk } from "../../src/types";

const EVENT: EventInput = {
    name: { html: "Demo" },
    currency: "AUD",
    start: { timezone: "Australia/Perth", utc: "2027-03-01T00:00:00Z" },
    end: { timezone: "Australia/Perth", utc: "2027-03-01T02:00:00Z" },
};
const PRICE = {
    base_price: "AUD,2500",
    country: "AU",
    scope: { type: "event", identifier: "2" },
} as const;
const WEBHOOK = {
    endpoint_url: "https://example.org/hooks",
    actions: ["event.created", "order.placed"],
} as const;
const SUBSCRIPTION = {
    endpoint_url: WEBHOOK.endpoint_url,
    actions: "event.created,order.placed",
};
const QUESTION = {
    question: { html: "Which session?" },
    type: "text",
} as const;
const SCHEDULE = {
    recurrence_rule: "DTSTART:20300301T000000Z\nRRULE:FREQ=DAILY;COUNT=3",
    occurrence_duration: 3600,
};

type Route = [
    target: string,
    invoke: (sdk: Sdk) => Promise<unknown>,
    body?: object,
];

// Keep examples synthetic and check their expected HTTP requests in the route suite
export const ROUTES: Route[] = [
    ["GET /users/me/", (s) => s.users.me()],
    ["GET /users/1/", (s) => s.users.get("1")],
    ["GET /users/me/organizations/", (s) => s.organizations.mine()],
    ["GET /users/1/organizations/", (s) => s.organizations.getByUser("1")],
    ["GET /organizations/1/members/", (s) => s.organizations.members("1")],
    ["GET /organizations/1/roles/", (s) => s.organizations.roles("1")],
    ["GET /events/2/", (s) => s.events.get("2")],
    ["GET /events/2/description/", (s) => s.events.description("2")],
    ["GET /series/3/", (s) => s.events.getSeries("3")],
    [
        "GET /organizations/1/events/?time_filter=current_future",
        (s) =>
            s.events.listByOrganization("1", {
                query: { time_filter: "current_future" },
            }),
    ],
    ["GET /venues/3/events/", (s) => s.events.listByVenue("3")],
    ["GET /series/3/events/", (s) => s.events.listBySeries("3")],
    [
        "POST /organizations/1/events/",
        (s) => s.events.create("1", EVENT),
        { event: EVENT },
    ],
    [
        "POST /events/2/",
        (s) => s.events.update("2", { listed: false }),
        { event: { listed: false } },
    ],
    [
        "POST /events/2/copy/",
        (s) => s.events.copy("2", { name: "Copy" }),
        { name: "Copy" },
    ],
    [
        "POST /events/2/schedules/",
        (s) => s.events.createSchedule("2", SCHEDULE),
        { schedule: SCHEDULE },
    ],
    ["POST /events/2/publish/", (s) => s.events.publish("2")],
    ["POST /events/2/unpublish/", (s) => s.events.unpublish("2")],
    ["POST /events/2/cancel/", (s) => s.events.cancel("2")],
    ["DELETE /events/2/", (s) => s.events.delete("2")],
    ["GET /events/search/", (s) => s.events.search()],
    ["GET /events/2/attendees/3/", (s) => s.attendees.get("2", "3")],
    ["GET /events/2/attendees/", (s) => s.attendees.listByEvent("2")],
    [
        "GET /organizations/1/attendees/",
        (s) => s.attendees.listByOrganization("1"),
    ],
    [
        "GET /events/2/teams/4/attendees/",
        (s) => s.attendees.listByTeam("2", "4"),
    ],
    ["GET /events/2/teams/", (s) => s.teams.listByEvent("2")],
    ["GET /events/2/teams/4/", (s) => s.teams.get("2", "4")],
    [
        "POST /events/2/teams/create/",
        (s) => s.teams.create("2", { name: "A" }),
        { public_event_id: "2", name: "A" },
    ],
    [
        "POST /events/2/teams/4/check_password/",
        (s) => s.teams.checkPassword("2", "4", "sample"),
        { password: "sample" },
    ],
    [
        "GET /events/2/teams/search/?term=A+%26+B",
        (s) => s.teams.search("2", "A & B"),
    ],
    ["GET /orders/3/", (s) => s.orders.get("3")],
    ["GET /organizations/1/orders/", (s) => s.orders.listByOrganization("1")],
    ["GET /users/1/orders/", (s) => s.orders.listByUser("1")],
    ["GET /events/2/orders/", (s) => s.orders.listByEvent("2")],
    [
        "POST /orders/3/refunds/",
        (s) => s.orders.refund("3", { reason: "duplicate_order" }),
        { reason: "duplicate_order" },
    ],
    [
        "GET /orders/3/get_retention_policy_information/",
        (s) => s.orders.getRetentionPolicy("3"),
    ],
    ["GET /venues/3/", (s) => s.venues.get("3")],
    ["GET /organizations/1/venues/", (s) => s.venues.listByOrganization("1")],
    [
        "POST /organizations/1/venues/",
        (s) => s.venues.create("1", { name: "Hall" }),
        { venue: { name: "Hall" } },
    ],
    [
        "POST /venues/3/",
        (s) => s.venues.update("3", { capacity: 30 }),
        { venue: { capacity: 30 } },
    ],
    ["GET /categories/", (s) => s.categories.list()],
    ["GET /categories/1/", (s) => s.categories.get("1")],
    ["GET /subcategories/", (s) => s.categories.listSubcategories()],
    ["GET /subcategories/2/", (s) => s.categories.getSubcategory("2")],
    ["GET /formats/", (s) => s.formats.list()],
    ["GET /formats/1/", (s) => s.formats.get("1")],
    [
        "GET /media/1/?width=10",
        (s) => s.media.get("1", { query: { width: 10 } }),
    ],
    [
        "GET /media/upload/?type=image-event-logo",
        (s) => s.media.prepareUpload("image-event-logo"),
    ],
    [
        "POST /media/upload/",
        (s) => s.media.completeUpload("grant"),
        { upload_token: "grant" },
    ],
    ["GET /discounts/3/", (s) => s.discounts.get("3")],
    [
        "GET /organizations/1/discounts/?scope=event&event_id=2",
        (s) =>
            s.discounts.listByOrganization("1", {
                scope: "event",
                event_id: "2",
            }),
    ],
    [
        "POST /organizations/1/discounts/",
        (s) =>
            s.discounts.create("1", {
                type: "public",
                percent_off: "10.00",
                event_id: "2",
            }),
        { discount: { type: "public", percent_off: "10.00", event_id: "2" } },
    ],
    [
        "POST /discounts/3/",
        (s) => s.discounts.update("3", { code: "A" }),
        { discount: { code: "A" } },
    ],
    ["DELETE /discounts/3/", (s) => s.discounts.delete("3")],
    ["GET /balance/1/events/2/", (s) => s.balance.get("1", "2")],
    [
        "GET /pricing/fee_rates/?country=AU&currency=AUD",
        (s) => s.pricing.feeRates({ country: "AU", currency: "AUD" }),
    ],
    [
        "POST /pricing/calculate_price_for_item/",
        (s) => s.pricing.calculate(PRICE),
        PRICE,
    ],
    [
        "GET /reports/sales/?event_ids=2%2C3",
        (s) => s.reports.sales({ event_ids: ["2", "3"] }),
    ],
    [
        "GET /reports/attendees/?event_ids=2",
        (s) => s.reports.attendees({ event_ids: ["2"] }),
    ],
    ["GET /events/2/display_settings/", (s) => s.displaySettings.get("2")],
    [
        "POST /events/2/display_settings/",
        (s) => s.displaySettings.update("2", { show_map: false }),
        { display_settings: { show_map: false } },
    ],
    [
        "GET /events/2/structured_content/",
        (s) => s.structuredContent.published("2"),
    ],
    [
        "GET /events/2/structured_content/edit/",
        (s) => s.structuredContent.working("2"),
    ],
    [
        "POST /events/2/structured_content/3/",
        (s) =>
            s.structuredContent.set("2", 3, {
                modules: [
                    { type: "text", data: { body: { text: "Doors at 7" } } },
                ],
                publish: false,
            }),
        {
            modules: [{ type: "text", data: { body: { text: "Doors at 7" } } }],
            publish: false,
        },
    ],
    [
        "GET /organizations/1/text_overrides/?text_codes=event_cancelled",
        (s) => s.textOverrides.get("1", { text_codes: ["event_cancelled"] }),
    ],
    [
        "POST /organizations/1/text_overrides/",
        (s) =>
            s.textOverrides.create("1", {
                strings: [
                    {
                        text_code: "event_cancelled",
                        message: "Event cancelled",
                    },
                ],
            }),
        {
            strings: [
                { text_code: "event_cancelled", message: "Event cancelled" },
            ],
        },
    ],
    ["GET /events/2/questions/", (s) => s.questions.listByEvent("2")],
    ["GET /events/2/questions/3/", (s) => s.questions.get("2", "3")],
    [
        "POST /events/2/questions/",
        (s) => s.questions.create("2", QUESTION),
        { question: QUESTION },
    ],
    ["DELETE /events/2/questions/3/", (s) => s.questions.delete("2", "3")],
    [
        "GET /events/2/canned_questions/",
        (s) => s.defaultQuestions.listByEvent("2"),
    ],
    [
        "GET /events/2/canned_questions/email/",
        (s) => s.defaultQuestions.get("2", "email"),
    ],
    [
        "POST /events/2/canned_questions/",
        (s) => s.defaultQuestions.create("2", { canned_type: "email" }),
        { question: { canned_type: "email" } },
    ],
    [
        "POST /events/2/canned_questions/email/",
        (s) => s.defaultQuestions.update("2", "email", { required: true }),
        { question: { required: true } },
    ],
    [
        "DELETE /events/2/canned_questions/email/",
        (s) => s.defaultQuestions.delete("2", "email"),
    ],
    ["GET /events/2/capacity_tier/", (s) => s.capacity.get("2")],
    [
        "POST /events/2/capacity_tier/",
        (s) => s.capacity.update("2", { capacity_total: null }),
        { capacity_tier: { capacity_total: null } },
    ],
    [
        "GET /organizations/1/seatmaps/",
        (s) => s.seatMaps.listByOrganization("1"),
    ],
    [
        "POST /events/2/seatmaps/",
        (s) => s.seatMaps.create("2", "E7-m1"),
        { source_seatmap_id: "E7-m1" },
    ],
    [
        "GET /events/2/inventory_tiers/",
        (s) => s.inventoryTiers.listByEvent("2"),
    ],
    ["GET /events/2/inventory_tiers/3/", (s) => s.inventoryTiers.get("2", "3")],
    [
        "POST /events/2/inventory_tiers/",
        (s) => s.inventoryTiers.create("2", { name: "A" }),
        { inventory_tier: { name: "A" } },
    ],
    [
        "POST /events/2/inventory_tiers/",
        (s) => s.inventoryTiers.createMany("2", [{ name: "B" }]),
        { inventory_tiers: [{ name: "B" }] },
    ],
    [
        "POST /events/2/inventory_tiers/3/",
        (s) => s.inventoryTiers.update("2", "3", { sort_order: 1 }),
        { inventory_tier: { sort_order: 1 } },
    ],
    [
        "POST /events/2/inventory_tiers/",
        (s) => s.inventoryTiers.updateMany("2", [{ id: "3", sort_order: 2 }]),
        { inventory_tiers: [{ id: "3", sort_order: 2 }] },
    ],
    [
        "DELETE /events/2/inventory_tiers/3/",
        (s) => s.inventoryTiers.delete("2", "3"),
    ],
    [
        "GET /events/2/ticket_buyer_settings/",
        (s) => s.ticketBuyerSettings.get("2"),
    ],
    [
        "POST /events/2/ticket_buyer_settings/",
        (s) => s.ticketBuyerSettings.update("2", { survey_name: "Entry" }),
        { ticket_buyer_settings: { survey_name: "Entry" } },
    ],
    ["GET /events/2/ticket_classes/", (s) => s.ticketClasses.listByEvent("2")],
    ["GET /events/2/ticket_classes/3/", (s) => s.ticketClasses.get("2", "3")],
    [
        "GET /events/2/ticket_classes/for_sale/",
        (s) => s.ticketClasses.forSale("2"),
    ],
    [
        "POST /events/2/ticket_classes/",
        (s) => s.ticketClasses.create("2", { name: "A", free: true }),
        { ticket_class: { name: "A", free: true } },
    ],
    [
        "POST /events/2/ticket_classes/3/",
        (s) => s.ticketClasses.update("2", "3", { hidden: true }),
        { ticket_class: { hidden: true } },
    ],
    ["GET /ticket_groups/1/", (s) => s.ticketGroups.get("1")],
    [
        "GET /organizations/1/ticket_groups/",
        (s) => s.ticketGroups.listByOrganization("1"),
    ],
    [
        "POST /organizations/1/ticket_groups/",
        (s) => s.ticketGroups.create("1", { name: "VIP" }),
        { ticket_group: { name: "VIP" } },
    ],
    [
        "POST /ticket_groups/3/",
        (s) => s.ticketGroups.update("3", { status: "live" }),
        { ticket_group: { status: "live" } },
    ],
    [
        "POST /organizations/1/events/2/ticket_classes/3/ticket_groups/",
        (s) => s.ticketGroups.setForTicketClass("1", "2", "3", ["4"]),
        { ticket_group_ids: ["4"] },
    ],
    ["DELETE /ticket_groups/3/", (s) => s.ticketGroups.delete("3")],
    [
        "GET /organizations/1/webhooks/",
        (s) => s.webhooks.listByOrganization("1"),
    ],
    [
        "POST /organizations/1/webhooks/",
        (s) => s.webhooks.create("1", WEBHOOK),
        SUBSCRIPTION,
    ],
    ["GET /webhooks/", (s) => s.webhooks.listLegacy()],
    ["POST /webhooks/", (s) => s.webhooks.createLegacy(WEBHOOK), SUBSCRIPTION],
    ["DELETE /webhooks/1/", (s) => s.webhooks.delete("1")],
];
