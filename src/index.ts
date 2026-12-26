import { AttendeesApi, TeamsApi } from "./attendees";
import { BaseApi } from "./baseApi";
import {
    CategoriesApi,
    FormatsApi,
    SubcategoriesApi,
    VenuesApi,
} from "./catalog";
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
import { MembersApi, OrganizationsApi, RolesApi } from "./organizations";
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

/** Resource methods and raw requests bound to one account. */
export interface EventbriteClient {
    request: JSONRequest;
    users: UserApi;
    organizations: OrganizationsApi;
    event: EventsApi;
    events: EventsApi;
    subcategories: SubcategoriesApi;
    members: MembersApi;
    roles: RolesApi;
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
 * @param config - Supply `auth.privateToken` or `auth.accessToken`, or use the
 *     `token` shorthand. Omit both options to read `EVENTBRITE_PRIVATE_TOKEN`.
 *
 * @returns A client whose resource methods share the same bearer token.
 *
 * @throws {TypeError} If the credentials or API root are invalid.
 * @throws {RangeError} If the timeout or retry count is out of range.
 *
 * @example
 * const client = createClient({ auth: { accessToken: connection.access_token } });
 * const { data, error } = await client.organizations.list();
 *
 * @remarks Explicit credentials bypass environment defaults. Blank, missing,
 *     or conflicting credentials throw during client creation.
 */
export const createClient = (config: SdkConfig = {}): EventbriteClient => {
    // Bind the account once so every resource uses the same credentials and retry policy
    const request = createRequest(config);
    const api = new BaseApi(request);
    const events = new EventsApi(api);

    return {
        request,
        users: new UserApi(api),
        organizations: new OrganizationsApi(api),
        event: events,
        events,
        subcategories: new SubcategoriesApi(api),
        members: new MembersApi(api),
        roles: new RolesApi(api),
        attendees: new AttendeesApi(api),
        teams: new TeamsApi(api),
        orders: new OrdersApi(api),
        venues: new VenuesApi(api),
        categories: new CategoriesApi(api),
        formats: new FormatsApi(api),
        discounts: new DiscountsApi(api),
        webhooks: new WebhooksApi(api),
        media: media(request, config),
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

export type Sdk = EventbriteClient;
export type * from "./attendees";
export type * from "./catalog";
export type * from "./commerce";
export type * from "./content";
export { keys } from "./env";
export { type ArgumentErrors, EventbriteError } from "./errors";
export type * from "./events";
export type {
    Controls,
    Expand,
    Expanded,
    ExpansionPath,
    ExpansionResource,
    ReadOptions,
} from "./expansions";
export type * from "./inventory";
export type * from "./media";
export type * from "./oauth";
export { createOAuth } from "./oauth";
export type * from "./orders";
export type * from "./organizations";
export type { PageOptions, PaginationOptions } from "./pagination";
export type * from "./questions";
export type * from "./result";
export {
    isEventbriteFailure,
    unwrapEventbritePageResult,
    unwrapEventbriteResult,
} from "./result";
export type * from "./tickets";
export type * from "./types";
export type { SdkConfig as EventbriteClientOptions } from "./types";
export type * from "./users";
export type * from "./webhooks";
