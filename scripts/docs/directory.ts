import type { Contract } from "./contracts";

/** Group related services in the endpoint catalogue. The sidebars sort by page title. */
export const groups = {
    "Accounts and integrations": [
        "users",
        "organizations",
        "members",
        "roles",
        "webhooks",
    ],
    "Event setup": [
        "events",
        "venues",
        "categories",
        "subcategories",
        "formats",
        "media",
    ],
    "Registration and orders": [
        "attendees",
        "teams",
        "orders",
        "questions",
        "defaultQuestions",
    ],
    "Tickets and inventory": [
        "ticketClasses",
        "ticketGroups",
        "ticketBuyerSettings",
        "inventoryTiers",
        "capacity",
        "seatMaps",
        "discounts",
    ],
    "Event content": ["displaySettings", "structuredContent", "textOverrides"],
    "Finance and reports": ["balance", "pricing", "reports"],
} as const;

export const services: Record<string, [title: string, description: string]> = {
    users: [
        "Users",
        "Identify the authenticated account with me() or look up a user.",
    ],
    organizations: [
        "Organisations",
        "Find the organisations available to a user.",
    ],
    members: ["Members", "Inspect an organisation's members and their grants."],
    roles: ["Roles", "Read role permissions using a continuation token."],
    webhooks: [
        "Webhooks",
        "Register and remove subscriptions for an organisation.",
    ],
    events: [
        "Events",
        "Event methods cover drafts, recurring events, publishing, and cancellations.",
    ],
    venues: ["Venues", "Create or update a reusable location."],
    categories: ["Categories", "Find a broad subject for an event."],
    subcategories: ["Subcategories", "Choose a more specific subject."],
    formats: ["Formats", "Identify a presentation format such as a workshop."],
    media: ["Media", "Upload an image or look up a media ID."],
    attendees: [
        "Attendees",
        "Attendee methods cover registrations and check-ins for events, organisations, and teams.",
    ],
    orders: [
        "Orders",
        "Inspect a purchase, check fee retention or submit an authorised refund.",
    ],
    teams: [
        "Teams",
        "Event team operations and their availability on the public API.",
    ],
    questions: ["Questions", "Manage custom registration questions."],
    defaultQuestions: [
        "Default questions",
        "Configure built-in registration fields.",
    ],
    ticketClasses: [
        "Ticket classes",
        "Manage ticket types or read buyer availability.",
    ],
    ticketGroups: [
        "Ticket groups",
        "Group tickets and replace a ticket class's group memberships.",
    ],
    ticketBuyerSettings: [
        "Buyer settings",
        "Change the settings buyers see at checkout.",
    ],
    capacity: ["Capacity", "Inspect or change event capacity."],
    inventoryTiers: [
        "Inventory tiers",
        "Manage one tier or save several tiers together.",
    ],
    seatMaps: ["Seat maps", "Find a seating layout and copy it to an event."],
    discounts: [
        "Discounts",
        "Find or change a code within its discount scope.",
    ],
    displaySettings: [
        "Display settings",
        "Configure an event listing's display options.",
    ],
    structuredContent: [
        "Structured content",
        "Read the working or published page and save a version.",
    ],
    textOverrides: [
        "Text overrides",
        "Look up or customise wording by text code.",
    ],
    balance: [
        "Balance",
        "Requirements for the restricted event balance endpoint.",
    ],
    pricing: [
        "Pricing",
        "Look up fee rates or calculate the price of an item.",
    ],
    reports: [
        "Reports",
        "Read sales and attendance reports for an organisation’s events.",
    ],
};

/** Use task names for the reader, independent of the spelling of a route. */
export const titles: Record<string, string> = {
    "users.me": "Identify the current user",
    "users.get": "Get a user profile",
    "organizations.list.mine": "List your organisations",
    "organizations.list.user": "List a user's organisations",
    "members.list": "List organisation members",
    "roles.list": "List organisation roles",
    "events.get": "Get an event",
    "events.description": "Get the event description",
    "events.getSeries": "Get the parent series",
    "events.list.organization": "List organisation events",
    "events.list.venue": "List events at a venue",
    "events.list.series": "List occurrences in a series",
    "events.create": "Create an event draft",
    "events.update": "Update an event",
    "events.copy": "Copy an event",
    "events.createSchedule": "Schedule a recurring event",
    "events.publish": "Publish an event",
    "events.unpublish": "Unpublish an event",
    "events.cancel": "Cancel an event",
    "events.delete": "Delete an event",
    "attendees.get": "Get an attendee",
    "attendees.list.event": "List event attendees",
    "attendees.list.organization": "List organisation attendees",
    "attendees.list.team": "List team attendees",
    "teams.list": "List event teams",
    "teams.get": "Get a team",
    "teams.create": "Create a team",
    "teams.checkPassword": "Check a team password",
    "teams.search": "Search for teams",
    "orders.get": "Get an order",
    "orders.list.organization": "List organisation orders",
    "orders.list.user": "List a user's orders",
    "orders.list.event": "List event orders",
    "orders.refund": "Refund an order",
    "orders.getRetentionPolicy": "Get the fee retention policy",
    "venues.get": "Get a venue",
    "venues.list": "List organisation venues",
    "venues.create": "Create a venue",
    "venues.update": "Update a venue",
    "categories.list": "List categories",
    "categories.get": "Get a category",
    "subcategories.list": "List subcategories",
    "subcategories.get": "Get a subcategory",
    "formats.list": "List event formats",
    "formats.get": "Get an event format",
    "media.get": "Get an image",
    "media.prepareUpload": "Prepare an upload",
    "media.completeUpload": "Register an uploaded image",
    "discounts.get": "Get a discount",
    "discounts.list": "Search for discounts",
    "discounts.create": "Create a discount",
    "discounts.update": "Update a discount",
    "discounts.delete": "Delete a discount",
    "balance.get": "Get the event balance",
    "pricing.list": "List fee rates",
    "pricing.calculate": "Calculate an item price",
    "reports.sales.organization": "Get a sales report",
    "reports.attendees.organization": "Get an attendance report",
    "reports.sales": "Get a legacy sales report",
    "reports.attendees": "Get a legacy attendance report",
    "displaySettings.get": "Get display settings",
    "displaySettings.update": "Update display settings",
    "structuredContent.published": "Read published content",
    "structuredContent.working": "Read working content",
    "structuredContent.set": "Replace content modules",
    "textOverrides.get": "Get text overrides",
    "textOverrides.create": "Create text overrides",
    "questions.list": "List custom questions",
    "questions.get": "Get a custom question",
    "questions.create": "Create a custom question",
    "questions.delete": "Delete a custom question",
    "defaultQuestions.list": "List built-in questions",
    "defaultQuestions.get": "Get a built-in question",
    "defaultQuestions.create": "Add a built-in question",
    "defaultQuestions.update": "Update a built-in question",
    "defaultQuestions.delete": "Remove a built-in question",
    "capacity.get": "Get event capacity",
    "capacity.update": "Update event capacity",
    "seatMaps.list": "List reusable seat maps",
    "seatMaps.create": "Copy a seat map",
    "inventoryTiers.list": "List inventory tiers",
    "inventoryTiers.get": "Get an inventory tier",
    "inventoryTiers.create": "Create one inventory tier",
    "inventoryTiers.createMany": "Create multiple inventory tiers",
    "inventoryTiers.update": "Update one inventory tier",
    "inventoryTiers.updateMany": "Update multiple inventory tiers",
    "inventoryTiers.delete": "Delete an inventory tier",
    "ticketBuyerSettings.get": "Get ticket buyer settings",
    "ticketBuyerSettings.update": "Update ticket buyer settings",
    "ticketClasses.list": "List ticket classes",
    "ticketClasses.get": "Get a ticket class",
    "ticketClasses.forSale": "List tickets for sale",
    "ticketClasses.create": "Create a ticket class",
    "ticketClasses.update": "Update a ticket class",
    "ticketGroups.get": "Get a ticket group",
    "ticketGroups.list": "List ticket groups",
    "ticketGroups.create": "Create a ticket group",
    "ticketGroups.update": "Update a ticket group",
    "ticketGroups.setForTicketClass": "Assign groups to a ticket class",
    "ticketGroups.delete": "Delete a ticket group",
    "webhooks.list": "List webhook subscriptions",
    "webhooks.create": "Register a webhook",
    "webhooks.delete": "Remove a webhook",
};

const guidance: Record<string, string> = {
    "reports.sales.organization":
        "Use the organisation that owns the selected events. Amounts are decimal strings. When grouping by currency, read `topic_totals` for each currency and `data[].topics` for each period. Eventbrite omits combined totals.",
    "reports.attendees.organization":
        "Use the organisation that owns the selected events. Read `totals` for all selected events or `topic_totals` for each group. One order can contain several attendees.",
    "reports.sales":
        "Omit the organisation only if your account still supports legacy reports.",
    "reports.attendees":
        "Omit the organisation only if your account still supports legacy reports.",
    "organizations.list.mine": "Omit user to use the account behind the token.",
    "organizations.list.user":
        "Pass the user ID to look up that account's organisations, subject to your access.",
    "members.list":
        "Use the organisation ID to inspect membership and role assignments.",
    "roles.list":
        "Resume with the continuation token. This endpoint has no page or size selector.",
    "events.list.organization":
        "Use an organisation ID to filter its events by date or status.",
    "events.list.venue":
        "Pass a venue ID alone. Organisation-only filters are unavailable here.",
    "events.list.series":
        "Pass a series ID alone to read individual occurrences.",
    "attendees.list.event": "Loads one page of attendees for an event.",
    "attendees.list.organization":
        "Pass an organisation ID without an event or team to read registrations across events.",
    "attendees.list.team":
        "Supply both the event and its team. This illustration shows the first page of 123 registrations. The team list returned HTTP 404 on the test event.",
    "orders.list.organization":
        "Use an organisation ID to read purchases across its events.",
    "orders.list.event":
        "Use the event ID without a user or organisation to read purchases for one event.",
    "orders.list.user":
        "Use the buyer's user ID without an event or organisation.",
    "ticketGroups.delete":
        "Remove ticket assignments before deleting the group. The test account returned `NOT_ALLOWED` while a class was assigned.",
    "textOverrides.get":
        "Supply the locale and one or more text codes. The response contains the matching strings and their scope.",
    "venues.update":
        "Include the venue address when changing capacity. Eventbrite rejected an update that only supplied capacity.",
    "events.unpublish":
        "Return a published event to draft status. The recorded failure shows an event that was already a draft.",
    "teams.get":
        "Retrieve a team by ID. The test event’s team list returned HTTP 404, so the successful response is illustrative.",
    "teams.checkPassword":
        "Exchange the team password for its access token. This requires an existing team. The response is illustrative.",
    "teams.list":
        "Read teams for this event. Adding a `term` to the SDK options selects the separate team search route.",
    "discounts.list":
        "Include `event_id` only for event scope, where it is required. Choose either `code` or `code_filter`.",
    "defaultQuestions.list":
        "Set `include_all: true` to see fields absent from the form. The test event returned 22 fields with this option and three when it was omitted.",
    "defaultQuestions.get":
        "Look up a built-in field by ID. On the test event, `first_name` returned settings with a null label and type. Looking up `email` returned HTTP 404 even though it appeared in the list.",
    "seatMaps.list":
        "Supply `venue_id` or `venue_name_filter`. The response contains all matching layouts without pagination.",
    "pricing.list":
        "Select a country and currency. The SDK also exposes this operation as `pricing.feeRates()`.",
    "ticketClasses.list":
        "Read ticket types for an event. The SDK option `forSale: true` selects the separate buyer availability route.",
    "events.get":
        "Include related resources in one request. An online event can have a null venue. An omitted relationship such as category has no field in the response.",
    "media.prepareUpload":
        "Request a short-lived grant. Send only the signed fields and file to the verified upload destination. Keep the API token on the server.",
    "ticketGroups.setForTicketClass":
        "Replace the ticket class's entire set of groups. Success returns HTTP 204 with no body.",
};

/** Describe scope constraints beside the actual request that enforces them. */
export const describe = (contract: Contract, api = false): string => {
    const { id, operationId, route, summary, group } = contract;
    const title = services[group]?.[0].toLowerCase() ?? group;
    const list = api
        ? `Returns a paginated list of ${title}.`
        : `Loads one page of ${title}.`;
    const description =
        guidance[operationId] ??
        (id.endsWith(".list") ? list : summary.replaceAll("\n", " "));
    const notes = [
        api
            ? description.replace(
                  "Loads one page of",
                  "Returns a paginated list of",
              )
            : description,
    ];
    if (route.note) notes.push(route.note);
    if (id === "orders.refund")
        notes.push(
            "Confirm access with Eventbrite before relying on this operation.",
        );
    if (
        id.startsWith("defaultQuestions.") &&
        contract.method !== "get" &&
        route.note
    )
        notes.push("Do not retry a write against an alternate URL.");
    return notes.join(" ");
};

/** Stable kebab-case slugs also identify operations which differ only in scope. */
export const slug = (value: string): string =>
    value
        .replace(/([a-z])([A-Z])/g, "$1-$2")
        .replace(/[. ]/g, "-")
        .toLowerCase();
export const anchor = (id: string): string =>
    id.replaceAll(".", "").toLowerCase();
export const sdkLink = (id: string): string =>
    `/docs/sdk-reference/${slug(id.split(".")[0] ?? id)}#${anchor(id)}`;

/** OpenAPI and the human reference share a single anchor for the three bulk/single writes. */
export const httpAnchor = (contract: Contract): string =>
    [
        "inventoryTiers.create",
        "inventoryTiers.createMany",
        "inventoryTiers.updateMany",
    ].includes(contract.id)
        ? "inventory-tiers-write"
        : slug(contract.operationId);

export const apiLink = (contract: Contract): string =>
    `/docs/api-reference/${slug(contract.group)}#${httpAnchor(contract)}`;
export const providerLink = (contract: Contract): string =>
    `https://www.eventbrite.com/platform/new/api#section-ref-${contract.route.source[0]}`;
