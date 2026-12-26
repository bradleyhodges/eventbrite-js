import { AttendeesApi, TeamsApi } from "./attendees";
import { BaseApi } from "./baseApi";
import { CategoriesApi, FormatsApi, VenuesApi } from "./catalog";
import { BalanceApi, DiscountsApi, PricingApi, ReportsApi } from "./commerce";
import {
    DisplaySettingsApi,
    StructuredContentApi,
    TextOverridesApi,
} from "./content";
import { EventsApi } from "./events";
import { CapacityApi, InventoryTiersApi, SeatMapsApi } from "./inventory";
import { media } from "./media";
import { OrdersApi } from "./orders";
import { OrganizationsApi } from "./organizations";
import { DefaultQuestionsApi, QuestionsApi } from "./questions";
import { createRequest } from "./request";
import {
    TicketBuyerSettingsApi,
    TicketClassesApi,
    TicketGroupsApi,
} from "./tickets";
import type { JSONRequest, SdkConfig } from "./types";
import { UserApi } from "./users";
import { WebhooksApi } from "./webhooks";

/**
 * One account's resource methods and raw request function.
 *
 * Resource methods accept API field names and return camel-case records. Lists
 * fetch one page at a time. Use `paginate` or `iterate` for longer reads.
 *
 * @remarks Invalid resource IDs raise `TypeError`. HTTP failures and invalid
 *     response envelopes raise `EventbriteError`. Caller cancellation propagates
 *     the abort reason.
 */
export interface Sdk {
    request: JSONRequest;
    users: UserApi;
    organizations: OrganizationsApi;
    events: EventsApi;
    attendees: AttendeesApi;
    teams: TeamsApi;
    orders: OrdersApi;
    venues: VenuesApi;
    categories: CategoriesApi;
    formats: FormatsApi;
    discounts: DiscountsApi;
    webhooks: WebhooksApi;
    media: ReturnType<typeof media>;
    ticketClasses: TicketClassesApi;
    ticketGroups: TicketGroupsApi;
    ticketBuyerSettings: TicketBuyerSettingsApi;
    inventoryTiers: InventoryTiersApi;
    capacity: CapacityApi;
    seatMaps: SeatMapsApi;
    questions: QuestionsApi;
    defaultQuestions: DefaultQuestionsApi;
    displaySettings: DisplaySettingsApi;
    structuredContent: StructuredContentApi;
    textOverrides: TextOverridesApi;
    balance: BalanceApi;
    pricing: PricingApi;
    reports: ReportsApi;
}

/**
 * Create an Eventbrite client for one account.
 *
 * @param config - Supply a private token or a connected user's access token. Omit
 *     `token` to load owner credentials through `keys()`.
 *
 * @returns A client whose resource methods share the same bearer token.
 *
 * @throws {TypeError} If the credentials or API root are invalid.
 * @throws {RangeError} If the timeout or retry count is out of range.
 *
 * @example
 * const client = eventbrite({ token: connection.accessToken });
 * const { organizations } = await client.organizations.mine();
 *
 * @remarks Pass `token` explicitly for connected accounts. An empty or undefined
 *     token then fails instead of selecting the owner's credentials.
 */
const eventbrite = (config: SdkConfig = {}): Sdk => {
    // Bind the account once so every resource uses the same credentials and retry policy
    const request = createRequest(config);
    const api = new BaseApi(request);

    return {
        request,
        users: new UserApi(api),
        organizations: new OrganizationsApi(api),
        events: new EventsApi(api),
        attendees: new AttendeesApi(api),
        teams: new TeamsApi(api),
        orders: new OrdersApi(api),
        venues: new VenuesApi(api),
        categories: new CategoriesApi(api),
        formats: new FormatsApi(api),
        discounts: new DiscountsApi(api),
        webhooks: new WebhooksApi(api),
        media: media(api, config),
        ticketClasses: new TicketClassesApi(api),
        ticketGroups: new TicketGroupsApi(api),
        ticketBuyerSettings: new TicketBuyerSettingsApi(api),
        inventoryTiers: new InventoryTiersApi(api),
        capacity: new CapacityApi(api),
        seatMaps: new SeatMapsApi(api),
        questions: new QuestionsApi(api),
        defaultQuestions: new DefaultQuestionsApi(api),
        displaySettings: new DisplaySettingsApi(api),
        structuredContent: new StructuredContentApi(api),
        textOverrides: new TextOverridesApi(api),
        balance: new BalanceApi(api),
        pricing: new PricingApi(api),
        reports: new ReportsApi(api),
    };
};

export default eventbrite;
