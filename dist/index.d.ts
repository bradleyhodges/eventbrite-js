/**
 * Use `value` for the amount in the currency's minor units and `display` for the
 * formatted amount.
 */
interface Money {
    currency: string;
    value: number;
    major_value?: string;
    display: string;
}
interface AddressInput {
    address_1?: string;
    address_2?: string;
    city?: string;
    region?: string;
    postal_code?: string;
    country?: string;
    latitude?: string;
    longitude?: string;
}
interface Address {
    address_1?: string | null;
    address_2?: string | null;
    city?: string | null;
    region?: string | null;
    postal_code?: string | null;
    country?: string;
    latitude?: string | null;
    longitude?: string | null;
    localized_address_display?: string;
    localized_area_display?: string;
    localized_multi_line_address_display?: string[];
}
interface Deleted {
    deleted: boolean;
}
type Strings = string | readonly string[];
interface EventTime {
    timezone: string;
    utc: string;
}
interface LocalTime extends EventTime {
    local: string;
}
/** Marketing preferences for the address on an order or attendee record. */
interface ContactListPreferences {
    _type?: "attendee_contact_list_preferences" | "order_contact_list_preferences";
    has_contact_list: boolean;
    has_opted_in: boolean;
}

interface TransportOptions {
    /** Per-attempt timeout in milliseconds. Defaults to 15,000. */
    timeoutMs?: number;
    /** A trusted Fetch implementation for testing or custom networking. */
    fetch?: typeof globalThis.fetch;
    /** Optional identifier appended to the SDK User-Agent (e.g. "my-app/1.0.0"). */
    userAgentSuffix?: string;
}
type HttpMethod = "DELETE" | "GET" | "HEAD" | "OPTIONS" | "PATCH" | "POST" | "PUT";
type ResponseType = "arrayBuffer" | "blob" | "json" | "raw" | "text";
type QueryValue = string | number | boolean | readonly (string | number | boolean)[] | null | undefined;
type Query = Record<string, QueryValue>;
/**
 * Request controls shared by services and custom requests. Eventbrite field
 * names stay as supplied, including filters with dotted names.
 */
interface RequestOptions<Filters extends Query = Query> {
    /** Arrays become comma-separated values. Null and undefined values are omitted. */
    params?: Filters;
    /** A v1 list or a v2 map indexed by resource type. */
    expand?: Strings | Record<string, Strings>;
    /** Extra headers. Authentication belongs to the client. */
    headers?: HeadersInit;
    /** Cancels both the active request and any pending retry delay. */
    signal?: AbortSignal | null;
    /** Override the per-attempt deadline for this request only. */
    timeoutMs?: number;
}
interface RawOptions extends RequestOptions {
    /** JSON values are serialised once. Pass strings or binary bodies verbatim. */
    body?: unknown;
    /** Defaults to JSON. In raw mode the caller owns the response body and sensitive headers. */
    responseType?: ResponseType;
}
/**
 * Call a relative v3 route directly and keep the original JSON field names.
 *
 * @param method - HTTP verb for the operation.
 * @param path - A path beginning with `/`, relative to the versioned API root.
 * @param options - Request parameters, headers, body and response format.
 *
 * @returns Parsed JSON by default, or `undefined` for an empty JSON response.
 *     A supplied generic type describes the wire data without validating it.
 *
 * @throws {EventbriteError} If request validation, transport or parsing fails.
 *
 * @example
 * const account = await client.request<{ id: string }>("GET", "/users/me/");
 */
interface JSONRequest {
    (method: HttpMethod, path: string, options: RawOptions & {
        responseType: "raw";
    }): Promise<Response>;
    (method: HttpMethod, path: string, options: RawOptions & {
        responseType: "text";
    }): Promise<string>;
    (method: HttpMethod, path: string, options: RawOptions & {
        responseType: "blob";
    }): Promise<Blob>;
    (method: HttpMethod, path: string, options: RawOptions & {
        responseType: "arrayBuffer";
    }): Promise<ArrayBuffer>;
    <T = unknown>(method: HttpMethod, path: string, options?: RawOptions): Promise<T>;
}
type PageQuery = {
    continuation?: string;
    page?: number;
    page_size?: number;
};
interface Pagination {
    object_count?: number;
    page_number?: number;
    page_size?: number;
    page_count?: number;
    continuation?: string | null;
    has_more_items?: boolean | null;
}
interface Resource {
    id: string;
    resource_uri?: string;
    _type?: string;
}
interface Html {
    html: string;
}
interface Text extends Html {
    text: string;
}
/** An unconfigured description can have null values for both representations. */
interface NullableText {
    text: string | null;
    html: string | null;
}

/** A private token for your own account or an OAuth grant for a connected account. */
type EventbriteAuth = {
    privateToken: string;
    accessToken?: never;
} | {
    accessToken: string;
    privateToken?: never;
};
/** Settings for one account. Omit both credential options to read EVENTBRITE_PRIVATE_TOKEN. */
interface SdkConfig extends TransportOptions {
    /** Explicit credentials. Supply exactly one token and omit the top-level `token`. */
    auth?: EventbriteAuth;
    /** Shorthand for a private or OAuth access token. Omit when using `auth`. */
    token?: string;
    /** Trusted API root including the version. Requires an explicit token. */
    baseUrl?: string;
    /** Extra attempts for repeatable reads, from zero to five. Defaults to two. */
    retries?: number;
}
interface EventbriteKeys {
    readonly EVENTBRITE_API_KEY: string;
    readonly EVENTBRITE_CLIENT_SECRET?: string;
    readonly EVENTBRITE_PRIVATE_TOKEN?: string;
    readonly NEXT_PUBLIC_EVENTBRITE_PUBLIC_TOKEN?: string;
}

/** Native expansion fields by Eventbrite resource. Keep the runtime and TS lists together. */
declare const fields: {
    readonly event: readonly ["logo", "venue", "organizer", "format", "category", "subcategory", "bookmark_info", "refund_policy", "ticket_availability", "external_ticketing", "music_properties", "publish_settings", "basic_inventory_info", "event_sales_status", "checkout_settings", "listing_properties", "has_digital_content"];
    readonly attendee: readonly ["event", "order", "promotional_code", "assigned_number", "answers", "survey", "survey_responses", "assigned_unit", "contact_list_preferences"];
    readonly order: readonly ["event", "attendees", "merchandise", "concierge", "refund_requests", "survey", "survey_responses", "answers", "ticket_buyer_settings", "contact_list_preferences"];
    readonly ticket_class: readonly ["event", "image"];
    readonly discount: readonly ["event", "ticket_group", "reserved_seating"];
    readonly inventory_tier: readonly ["image"];
    readonly seatmap: readonly ["event", "venue", "basic_inventory_info"];
};
type ExpansionResource = keyof typeof fields;
type Field<K extends ExpansionResource> = (typeof fields)[K][number];
/** Follow only relationships that lead to another expandable object. */
declare const links: {
    readonly event: {};
    readonly order: {
        readonly event: "event";
        readonly attendees: "attendee";
    };
    readonly attendee: {
        readonly event: "event";
        readonly order: "order";
    };
    readonly ticket_class: {
        readonly event: "event";
    };
    readonly discount: {
        readonly event: "event";
    };
    readonly seatmap: {
        readonly event: "event";
    };
    readonly inventory_tier: {};
};
type Edges<K extends ExpansionResource> = (typeof links)[K];
type Depth = [never, 0, 1, 2, 3];
type ExpansionPath<K extends ExpansionResource, D extends number = 4> = Field<K> | (D extends 1 ? never : {
    [R in keyof Edges<K> & string]: `${R}.${ExpansionPath<Edges<K>[R] & ExpansionResource, Depth[D]>}`;
}[keyof Edges<K> & string]);
type Fields<K extends ExpansionResource> = ExpansionPath<K> | readonly ExpansionPath<K>[];
declare const related: {
    readonly event: readonly ["event"];
    readonly ticket_class: readonly ["ticket_class", "event"];
    readonly attendee: readonly ["attendee", "order", "event"];
    readonly order: readonly ["order", "attendee", "event"];
    readonly discount: readonly ["discount", "event"];
    readonly seatmap: readonly ["seatmap", "event"];
    readonly inventory_tier: readonly ["inventory_tier"];
};
type ExpansionMap<K extends ExpansionResource> = {
    [R in K | (typeof related)[K][number]]?: Field<R> | readonly Field<R>[];
};
type Expand<K extends ExpansionResource> = Fields<K> | ExpansionMap<K>;
type Values<E> = E extends readonly (infer V)[] ? V : E;
type Root<E> = E extends `${infer Head}.${string}` ? Head : E;
/** Preserve nullable and optional relationships even when explicitly requested. */
type Expanded<T, K extends ExpansionResource, E> = E extends undefined ? T : Omit<T, Exclude<Field<K>, Root<Values<E extends ExpansionMap<K> ? E[K] : E>>>>;
type Controls = Pick<RequestOptions, "signal" | "headers" | "timeoutMs">;
type ReadOptions<K extends ExpansionResource> = Controls & {
    expand?: Expand<K>;
};

type ArgumentErrors = Record<string, string[]>;
/**
 * A provider or SDK failure with no original request, headers or body attached.
 *
 * Use `code` for programmatic handling and `retryAfterMs` to schedule a later
 * read. Provider descriptions and field messages may still contain user data.
 */
declare class EventbriteError extends Error {
    readonly name = "EventbriteError";
    readonly status?: number;
    readonly code: string;
    readonly description?: string;
    readonly argumentErrors?: ArgumentErrors;
    readonly retryAfterMs?: number;
    readonly requestId?: string;
    /** Attempts sent by the transport, including the first request. */
    readonly attempts?: number;
    /**
     * Build a stable error message from a provider or SDK code.
     *
     * @param code - The identifier used to classify the failure.
     * @param details - Optional redacted diagnostics and retry timing.
     */
    constructor(code: string, details?: {
        status?: number;
        description?: string;
        argumentErrors?: ArgumentErrors;
        retryAfterMs?: number;
        requestId?: string;
        attempts?: number;
    });
}

/** Position and total reported by Eventbrite. Unknown values stay null. */
interface EventbritePageMeta {
    page: number | null;
    limit: number | null;
    total: number | null;
    pageCount: number | null;
    hasMore: boolean | null;
    continuation: string | null;
    locale?: string;
}
interface EventbriteFailure {
    data: null;
    error: EventbriteError;
    count: null;
    meta: null;
}
interface EventbriteSuccess<T> {
    data: T;
    error: null;
    count: null;
    meta: null;
}
interface EventbritePage<T> {
    data: T[];
    error: null;
    /** Total matching records across pages, when reported by Eventbrite. */
    count: number | null;
    meta: EventbritePageMeta;
}
interface EventbriteCollection<T> extends EventbritePage<T> {
    /** The final position lets a bounded import resume without discarding rows. */
    meta: EventbritePageMeta & {
        pagesFetched: number;
    };
}
type EventbriteResult<T> = EventbriteSuccess<T> | EventbriteFailure;
type EventbritePageResult<T> = EventbritePage<T> | EventbriteFailure;
type EventbriteCollectionResult<T> = EventbriteCollection<T> | EventbriteFailure;
/** Normalise expected request, parsing and validation failures at one boundary. */
declare const failure: (error: unknown) => EventbriteFailure;
/** Include synchronous argument validation in the same result as the request. */
declare const toResult: <T>(operation: () => Promise<T>) => Promise<EventbriteResult<T>>;
/** Narrow any service result to its typed failure. */
declare const isEventbriteFailure: (result: EventbriteResult<unknown> | EventbritePageResult<unknown>) => result is EventbriteFailure;
/** Return the data or throw the original typed error for exception-based callers. */
declare const unwrapEventbriteResult: <T>(result: {
    data: T;
    error: null;
} | EventbriteFailure) => T;
/** Keep the complete page and metadata or throw its typed failure. */
declare const unwrapEventbritePageResult: <T>(result: EventbritePageResult<T>) => EventbritePage<T>;

/** Use one position at a time. Omit both to read the first page. */
type PageOptions = Controls & {
    /** Request a page size supported by this endpoint. This does not cap an entire export. */
    limit?: number;
} & ({
    page?: number;
    continuation?: never;
} | {
    continuation: string;
    page?: never;
});
interface PaginationOptions {
    /** Optional ceiling for a bounded import, starting at the supplied position. */
    maxPages?: number;
}
type PageSize = "variable" | 50 | "unpaged" | "cursor";

interface ListEndpoint {
    path: string;
    key: string;
    params?: Query;
    size?: PageSize;
    kind?: ExpansionResource;
}
type Keys<T> = T extends unknown ? keyof T : never;
type Exclusive<T, K extends PropertyKey = Keys<T>> = T extends unknown ? T & Partial<Record<Exclude<K, keyof T>, never>> : never;
/** Shared wire conventions. Services own the route, filters and body of each operation. */
declare class BaseApi {
    #private;
    constructor(request: JSONRequest);
    get<T>(route: string, options?: RequestOptions, params?: Query, kind?: ExpansionResource): Promise<T>;
    post<T>(route: string, body: object | undefined, options?: RequestOptions, kind?: ExpansionResource): Promise<T>;
    /** Restricted refunds can succeed without a JSON acknowledgement. */
    submit(route: string, body: object, options?: RequestOptions): Promise<null>;
    remove<T = Deleted>(route: string, options?: RequestOptions): Promise<T>;
    /** Parse the native collection directly. Only the public method converts failures to results. */
    list<T>(endpoint: ListEndpoint, options: PageOptions & RequestOptions): Promise<EventbritePage<T>>;
}
/** All services on an account reuse the same authenticated transport. */
declare abstract class ResourceApi {
    protected readonly api: BaseApi;
    constructor(api: BaseApi);
}
type Arguments<P> = Record<never, never> extends P ? [options?: P] : [options: P];
/** Each collection specifies only its supported scope, filters and native envelope. */
declare abstract class CollectionService<T, P extends PageOptions> extends ResourceApi {
    protected abstract endpoint(options: P): ListEndpoint;
    /** Fetch one page. The count is the provider's total across all matching pages. */
    list(...[options]: Arguments<P>): Promise<EventbritePageResult<T>>;
    /** Collect in order. A failed page discards the partial array. */
    iterate(...[options]: Arguments<P & PaginationOptions>): Promise<EventbriteCollectionResult<T>>;
    /** Fetch on demand. A failed request throws after any previously delivered rows. */
    stream(...[options]: Arguments<P & PaginationOptions>): AsyncGenerator<T>;
    /** Yield complete pages for checkpointing. Break to stop before the next request. */
    pages(...[options]: Arguments<P & PaginationOptions>): AsyncGenerator<EventbritePage<T>>;
    /** Resolve the endpoint once, on first consumption, and retain its filters between pages. */
    private readPages;
}

interface VenueInput {
    name: string;
    address?: AddressInput;
    google_place_id?: string;
    organizer_id?: string;
    age_restriction?: string;
    capacity?: number;
}
interface Venue extends Resource {
    name: string;
    address: Address;
    organizer_id?: string;
    user_id?: string;
    google_place_id?: string | null;
    places?: unknown[];
    age_restriction?: string | null;
    capacity?: number | null;
    latitude?: string | null;
    longitude?: string | null;
}
interface Format extends Resource {
    name: string;
    name_localized?: string;
    short_name?: string;
    short_name_localized?: string;
    locale?: string;
}
interface Category extends Format {
    subcategories?: Subcategory[];
}
interface Subcategory extends Format {
    parent_category?: Category;
}
type ListVenuesOptions = PageOptions & {
    organization: string;
};
/** Scope the venue list to an organisation and look up saved venues by ID. */
declare class VenuesApi extends CollectionService<Venue, ListVenuesOptions> {
    /** Browse the organisation's reusable locations. */
    protected endpoint(options: ListVenuesOptions): ListEndpoint;
    /** Resolve a venue reference to its address and available coordinates. */
    get(options: Controls & {
        venue: string;
    }): Promise<EventbriteResult<Venue>>;
    /** Register a venue for use across the organisation's events. */
    create(options: Controls & {
        organization: string;
        input: VenueInput;
    }): Promise<EventbriteResult<Venue>>;
    /** Change shared venue details for all events using this location. */
    update(options: Controls & {
        venue: string;
        input: Partial<VenueInput>;
    }): Promise<EventbriteResult<Venue>>;
}
declare class CategoriesApi extends CollectionService<Category, PageOptions> {
    /** Browse top-level subjects, including any nested subcategories. */
    protected endpoint(options: PageOptions): ListEndpoint;
    /** Resolve an event's subject classification by category ID. */
    get(options: Controls & {
        category: string;
    }): Promise<EventbriteResult<Category>>;
}
declare class SubcategoriesApi extends CollectionService<Subcategory, PageOptions> {
    /** Browse all subjects independently of their parent categories. */
    protected endpoint(options: PageOptions): ListEndpoint;
    /** Resolve the `subcategory` record and any included parent category. */
    get(options: Controls & {
        subcategory: string;
    }): Promise<EventbriteResult<Subcategory>>;
}
declare class FormatsApi extends CollectionService<Format, PageOptions> {
    /** Browse presentation formats available for an event. */
    protected endpoint(options: PageOptions): ListEndpoint;
    /** Look up the display labels for an event format. */
    get(options: Controls & {
        format: string;
    }): Promise<EventbriteResult<Format>>;
}

type ImageType = "image-event-logo" | "image-event-logo-preserve-quality" | "image-event-view-from-seat" | "image-organizer-logo" | "image-user-photo" | "image-structured-content";
interface Image extends Resource {
    url: string;
    original?: {
        url: string;
        width: number;
        height: number;
    };
    aspect_ratio?: string;
    focal_point?: Record<string, unknown> | null;
    image_sizes?: {
        small?: string;
        medium?: string;
        large?: string;
    };
    edge_color?: string | null;
    edge_color_set?: boolean;
    crop_mask?: CropMask | null;
}
interface CropMask {
    top_left: {
        x: number;
        y: number;
    };
    width: number;
    height: number;
}
/**
 * Temporary credentials for one multipart transfer. Keep the token private
 * and preserve the exact spelling and case of the signed upload_data keys.
 */
interface UploadInstructions {
    upload_url: string;
    upload_method: "POST";
    upload_data: Record<string, string>;
    upload_token: string;
    file_parameter_name: string;
}
interface GetMediaOptions extends Controls {
    media: string;
    width?: number;
    height?: number;
}
interface PrepareUploadOptions extends Controls {
    type: ImageType;
}
interface CompleteUploadOptions extends Controls {
    upload_token: string;
    crop_mask?: CropMask;
}
interface UploadOptions extends PrepareUploadOptions {
    file: Blob;
    /** Defaults to the File's name, or "image" for a plain Blob. */
    filename?: string;
    crop_mask?: CropMask;
}
interface MediaApi {
    /**
     * Look up an image by its media ID.
     *
     * @param options - Media ID and optional thumbnail dimensions.
     *
     * @returns The image URL and available metadata, or a service error.
     */
    get(options: GetMediaOptions): Promise<EventbriteResult<Image>>;
    /**
     * Obtain signed form fields for a manual upload. Verify the destination
     * and send only these fields and the file, without the API bearer token.
     *
     * @param options - Intended use of the image and request controls.
     *
     * @returns A single-use grant or a service error.
     */
    prepareUpload(options: PrepareUploadOptions): Promise<EventbriteResult<UploadInstructions>>;
    /**
     * Register a successfully transferred image with Eventbrite.
     *
     * @param options - Single-use upload token and optional crop rectangle.
     *
     * @returns The registered image or a service error.
     */
    completeUpload(options: CompleteUploadOptions): Promise<EventbriteResult<Image>>;
    /**
     * Obtain a grant, transfer the file once, then register it with Eventbrite.
     *
     * @param options - The image, its use and optional crop. The timeout applies
     *     separately to each request. Cancellation applies to all three.
     *
     * @returns The registered image or a failure from the first unsuccessful step.
     *
     * @example
     * const { data, error } = await client.media.upload({
     *     type: "image-event-logo",
     *     file,
     *     filename: "logo.png",
     * });
     * if (!error) await client.events.update({ event, input: { logo_id: data.id } });
     */
    upload(options: UploadOptions): Promise<EventbriteResult<Image>>;
}
/**
 * Share authenticated requests between manual and composed media operations.
 * Only the outer service call converts a failure to a result.
 *
 * @param request - The client's authenticated request function.
 * @param config - Trusted Fetch implementation and default transfer timeout.
 *
 * @returns Image lookup and upload methods scoped to this account.
 */
declare const media: (request: JSONRequest, config: SdkConfig) => MediaApi;

interface HoldInput {
    id?: string;
    event_id?: string;
    name?: string;
    abbreviation?: string;
    sort_order?: number;
    color?: string;
    quantity_total?: number;
    is_deleted?: boolean;
}
interface Hold extends Resource {
    event_id: string;
    name: string;
    abbreviation?: string;
    sort_order?: number;
    color?: string;
    quantity_sold: number;
    quantity_total: number;
    quantity_pending: number;
}
interface CapacityTier {
    resource_uri?: string;
    event_id: string;
    quantity_total: number;
    quantity_pending: number;
    quantity_sold: number;
    capacity_total: number;
    capacity_pending: number;
    capacity_sold: number;
    capacity_is_custom: boolean;
    holds?: Hold[];
}
interface CapacityInput {
    capacity_total?: number | null;
    holds?: HoldInput[];
}
declare class CapacityApi extends ResourceApi {
    /** Inspect event-wide inventory totals and any reserved holds. */
    get(options: Controls & {
        event: string;
    }): Promise<EventbriteResult<CapacityTier>>;
    /** Supply `capacity_total` when adding holds to an event without a capacity. */
    update(options: Controls & {
        event: string;
        input: CapacityInput;
    }): Promise<EventbriteResult<CapacityTier>>;
}
interface InventoryInput {
    name: string;
    tier?: number;
    seatmap_number?: 0 | 1;
    sort_order?: number;
    color?: string;
    quantity_total?: number;
    count_against_event_capacity?: boolean;
    image_id?: string | null;
}
type InventoryUpdate = Partial<Pick<InventoryInput, "name" | "sort_order" | "color" | "quantity_total" | "image_id">> & {
    capacity_total?: number;
    holds?: HoldInput[] | null;
};
interface InventoryTier extends Resource {
    event_id: string;
    name: string;
    tier: number;
    seatmap_number?: number;
    sort_order?: number;
    color?: string;
    count_against_event_capacity?: boolean;
    image_id?: string | null;
    image?: Image | null;
    quantity_held?: number;
    quantity_sold: number;
    quantity_total: number;
    quantity_pending: number;
    capacity_total: number;
    ticket_class_ids?: string[];
    holds?: Hold[] | null;
}
type SingleTier<E extends Expand<"inventory_tier"> | undefined = undefined> = {
    inventory_tier: Expanded<InventoryTier, "inventory_tier", E>;
};
type MultipleTiers = {
    inventory_tiers: InventoryTier[];
};
type TierOptions = Controls & {
    event: string;
    inventoryTier: string;
};
type ListInventoryTiersOptions = PageOptions & ReadOptions<"inventory_tier"> & {
    event: string;
    seatmap_number?: number;
    count_against_event_capacity?: boolean;
};
/** Single and bulk tier operations share a route and have distinct native envelopes. */
declare class InventoryTiersApi extends CollectionService<InventoryTier, ListInventoryTiersOptions> {
    /** Filter allocations by seat map or contribution to event capacity. */
    protected endpoint(options: ListInventoryTiersOptions): ListEndpoint;
    /** Inspect one allocation and optionally expand its image. */
    get<const E extends Expand<"inventory_tier"> | undefined = undefined>(options: TierOptions & {
        expand?: E;
    }): Promise<EventbriteResult<SingleTier<E>>>;
    /** Allocate inventory to a new tier under `inventory_tier`. */
    create(options: Controls & {
        event: string;
        input: InventoryInput;
    }): Promise<EventbriteResult<SingleTier>>;
    /** Create multiple tiers in one call with no existing tier IDs. */
    createMany(options: Controls & {
        event: string;
        input: readonly InventoryInput[];
    }): Promise<EventbriteResult<MultipleTiers>>;
    /** Adjust one allocation or reassign quantities between holds. */
    update(options: TierOptions & {
        input: InventoryUpdate;
    }): Promise<EventbriteResult<SingleTier>>;
    /**
     * Modify several existing allocations in a single request.
     *
     * @param options - Event ID and changes identified by each tier's existing ID.
     *
     * @returns Updated tiers under `inventory_tiers`, or a service error.
     *
     * @example
     * await client.inventoryTiers.updateMany({
     *     event,
     *     input: [
     *         { id: floorId, sort_order: 1 },
     *         { id: balconyId, sort_order: 2 },
     *     ],
     * });
     */
    updateMany(options: Controls & {
        event: string;
        input: readonly (InventoryUpdate & {
            id: string;
        })[];
    }): Promise<EventbriteResult<MultipleTiers>>;
    /** Remove an allocation and preserve the provider's boolean or string deletion flag. */
    delete(options: TierOptions): Promise<EventbriteResult<{
        deleted: boolean | string;
    }>>;
}
interface BasicInventoryInfo {
    has_inventory_tiers: boolean;
    has_add_ons: boolean;
    has_ticket_classes: boolean;
    has_donations: boolean;
    has_ticket_rules: boolean;
    has_admission_tiers: boolean;
    has_holds: boolean;
}
interface SeatMap {
    id?: string;
    name: string | null;
    event_id: string;
    venue_id: string;
    capacity: number;
    event?: Event | null;
    venue?: Venue | null;
    basic_inventory_info?: BasicInventoryInfo;
    thumbnail_url?: string | null;
}
/** Eventbrite needs a venue identifier or a venue name to resolve reusable layouts. */
type ListSeatMapsOptions = ReadOptions<"seatmap"> & {
    organization: string;
    page?: never;
    continuation?: never;
    limit?: never;
} & ({
    venue_id: string;
    venue_name_filter?: string;
} | {
    venue_id?: string;
    venue_name_filter: string;
});
declare class SeatMapsApi extends CollectionService<SeatMap, ListSeatMapsOptions> {
    /** Eventbrite currently returns all matching layouts in a single response. */
    protected endpoint(options: ListSeatMapsOptions): ListEndpoint;
    /** Copy a reusable seating layout into an event. */
    create(options: Controls & {
        event: string;
        input: {
            source_seatmap_id: string;
        };
    }): Promise<EventbriteResult<SeatMap>>;
}

interface TicketInput {
    name?: string;
    image_id?: string | null;
    description?: string;
    /** Currency and minor units, for example AUD,2500. */
    cost?: string;
    sorting?: number;
    capacity?: number | null;
    quantity_total?: number;
    donation?: boolean;
    free?: boolean;
    include_fee?: boolean;
    split_fee?: boolean;
    hide_description?: boolean;
    hide_sale_dates?: boolean;
    sales_channels?: string[];
    sales_start?: string | null;
    sales_end?: string | null;
    sales_end_relative?: {
        relative_to_event: "start_time" | "end_time";
        offset: number;
    };
    sales_start_after?: string | null;
    minimum_quantity?: number;
    maximum_quantity?: number;
    auto_hide?: boolean;
    auto_hide_before?: string;
    auto_hide_after?: string;
    has_pdf_ticket?: boolean;
    hidden?: boolean;
    order_confirmation_message?: string;
    delivery_methods?: Strings;
    inventory_tier_id?: string;
    ticket_classes?: TicketInput[];
}
interface TicketClass extends Resource {
    name: string | null;
    event_id?: string;
    event?: Event;
    image?: Image | null;
    display_name?: string | null;
    category?: string;
    image_id?: string | null;
    description?: string | null;
    cost?: Money | null;
    fee?: Money | null;
    tax?: Money | null;
    actual_cost?: Money | null;
    actual_fee?: Money | null;
    sorting?: number | null;
    capacity?: number | null;
    quantity_total?: number | null;
    quantity_sold?: number | null;
    quantity_pending?: number;
    waitlist_held?: number;
    sales_end_relative?: TicketInput["sales_end_relative"] | null;
    donation?: boolean | null;
    free?: boolean | null;
    include_fee?: boolean | null;
    split_fee?: boolean | null;
    hide_description?: boolean | null;
    hide_sale_dates?: boolean | null;
    sales_channels?: string[] | null;
    sales_start?: string | null;
    sales_end?: string | null;
    sales_start_after?: string | null;
    minimum_quantity?: number | null;
    maximum_quantity?: number | null;
    maximum_quantity_per_order?: number;
    maximum_quantity_per_order_without_pending?: number;
    auto_hide?: boolean | null;
    auto_hide_before?: string | null;
    auto_hide_after?: string | null;
    has_pdf_ticket?: boolean | null;
    hidden?: boolean | null;
    hidden_currently?: boolean;
    early_access_purchase_windows?: boolean;
    ticket_parent_id?: string | null;
    payment_constraints?: unknown[];
    order_confirmation_message?: string | null;
    delivery_methods?: string[] | null;
    inventory_tier_id?: string | null;
    secondary_assignment_enabled?: boolean;
    on_sale_status?: string;
    variant_id?: string | null;
    variant_input_type?: string;
    variants?: TicketVariant[];
}
interface TicketVariant extends Partial<Resource> {
    include_fee?: boolean;
    currency?: string;
    fee_components?: unknown[];
    shipping_components?: unknown[];
    tax_components?: unknown[];
    ticket_options_range?: unknown[];
    checkout_group_id?: string;
    payment_constraints?: unknown[];
    hide_sale_dates?: boolean;
    is_bogo_ticket?: boolean;
    early_access_purchase_windows?: boolean;
    ticket_requirement_mode?: string | null;
    name: string | null;
    category?: string;
    display_name?: string;
    description?: string | null;
    primary?: boolean;
    code?: string | null;
    free?: boolean;
    cost?: Money | null;
    total_cost?: Money | null;
    fee?: Money | null;
    tax?: Money | null;
    tax_and_fee?: Money | null;
    original_cost?: Money | null;
    original_total_cost?: Money | null;
    original_fee?: Money | null;
    original_tax?: Money | null;
    on_sale_status?: string;
    amount_off?: Money | null;
    percent_off?: string | null;
    color?: string | null;
    image_id?: string | null;
}
type PointOfSale = "online" | "at_the_door";
type TicketScope = PageOptions & ReadOptions<"ticket_class"> & {
    event: string;
    pos?: PointOfSale;
};
type SaleFilters = {
    code?: string;
    hold_id?: string;
};
type TicketsForSaleOptions = TicketScope & SaleFilters;
type ListTicketClassesOptions = TicketScope & Exclusive<{
    forSale?: false;
    category?: Strings;
    include_holds?: boolean;
} | ({
    forSale: true;
} & SaleFilters)>;
/** Distinguish organiser inventory from the ticket classes currently available to buyers. */
declare class TicketClassesApi extends CollectionService<TicketClass, ListTicketClassesOptions> {
    /** Keep promo codes on the buyer route and private hold filters on the organiser route. */
    protected endpoint(options: ListTicketClassesOptions): ListEndpoint;
    /** Inspect sale conditions, with optional event and image expansions. */
    get<const E extends Expand<"ticket_class"> | undefined = undefined>(options: Controls & {
        event: string;
        ticketClass: string;
        expand?: E;
    }): Promise<EventbriteResult<Expanded<TicketClass, "ticket_class", E>>>;
    /**
     * Read tickets available to a buyer. For automatic pagination use
     * `ticketClasses.iterate({ event, forSale: true })`.
     *
     * @param options - Event ID and optional point of sale, access code or hold.
     *
     * @returns One page of available tickets or a service error.
     */
    forSale(options: TicketsForSaleOptions): Promise<EventbritePageResult<TicketClass>>;
    /**
     * Add a ticket type to an event.
     *
     * @param options - Event ID and sale terms. Express `cost` as currency
     *     and minor units.
     *
     * @returns The saved class with its assigned ID, or a service error.
     *
     * @example
     * const ticket = await client.ticketClasses.create({
     *     event,
     *     input: { name: "Admission", quantity_total: 100, cost: "AUD,2500" },
     * });
     */
    create(options: Controls & {
        event: string;
        input: TicketInput;
    }): Promise<EventbriteResult<TicketClass>>;
    /** Change selected prices, sale dates or availability on an existing class. */
    update(options: Controls & {
        event: string;
        ticketClass: string;
        input: TicketInput;
    }): Promise<EventbriteResult<TicketClass>>;
}
type GroupStatus = "transfer" | "live" | "deleted" | "archived";
interface TicketGroupInput {
    name?: string;
    status?: GroupStatus;
    event_ticket_ids?: Record<string, string[]>;
}
interface TicketGroup extends Resource {
    name: string;
    status: GroupStatus;
    event_ticket_ids?: Record<string, string[]>;
    tickets?: TicketClass[];
}
type ListTicketGroupsOptions = PageOptions & {
    organization: string;
    status?: GroupStatus | "all";
};
declare class TicketGroupsApi extends CollectionService<TicketGroup, ListTicketGroupsOptions> {
    /** Find groups in one organisation, optionally filtering by status. */
    protected endpoint(options: ListTicketGroupsOptions): ListEndpoint;
    /** Inspect a group and any ticket mappings across its events. */
    get(options: Controls & {
        ticketGroup: string;
    }): Promise<EventbriteResult<TicketGroup>>;
    /** Group tickets across events with `event_ticket_ids` keyed by event ID. */
    create(options: Controls & {
        organization: string;
        input: TicketGroupInput;
    }): Promise<EventbriteResult<TicketGroup>>;
    /** Change a group's details or its ticket assignments. */
    update(options: Controls & {
        ticketGroup: string;
        input: TicketGroupInput;
    }): Promise<EventbriteResult<TicketGroup>>;
    /**
     * Replace all group memberships for a single ticket class.
     *
     * @param options - Organisation, event, ticket class and the complete set
     *     of group IDs to keep. An empty array removes every membership.
     *
     * @returns A result with null data. Check `error` to detect failure.
     *
     * @example
     * const { error } = await client.ticketGroups.setForTicketClass({
     *     organization, event, ticketClass,
     *     input: { ticket_group_ids: [groupId] },
     * });
     */
    setForTicketClass(options: Controls & {
        organization: string;
        event: string;
        ticketClass: string;
        input: {
            ticket_group_ids: readonly string[];
        };
    }): Promise<EventbriteResult<null>>;
    /** Remove an organisation's ticket group. */
    delete(options: Controls & {
        ticketGroup: string;
    }): Promise<EventbriteResult<Deleted>>;
}
interface TicketBuyerInput {
    confirmation_message?: Html;
    instructions?: Html;
    refund_request_enabled?: boolean;
    redirect_url?: string | null;
    sales_ended_message?: Html;
    allow_attendee_update?: boolean;
    survey_name?: string;
    survey_info?: Html;
    survey_time_limit?: number;
    survey_respondent?: ("ticket_buyer" | "attendee")[];
    survey_ticket_classes?: string[];
}
interface TicketBuyerSettings {
    resource_uri?: string;
    collect_questions_after_payment?: boolean;
    event_id: string;
    confirmation_message?: NullableText;
    instructions?: NullableText;
    refund_request_enabled?: boolean;
    redirect_url?: string | null;
    sales_ended_message?: NullableText;
    allow_attendee_update?: boolean;
    survey_name?: string;
    survey_info?: NullableText;
    survey_time_limit?: number;
    survey_respondent?: string | string[];
    survey_ticket_classes?: string[];
}
declare class TicketBuyerSettingsApi extends ResourceApi {
    /** Inspect buyer confirmation, survey and refund settings. */
    get(options: Controls & {
        event: string;
    }): Promise<EventbriteResult<TicketBuyerSettings>>;
    /** Configure checkout rules. A `redirect_url` overrides the confirmation message. */
    update(options: Controls & {
        event: string;
        input: TicketBuyerInput;
    }): Promise<EventbriteResult<TicketBuyerSettings>>;
}

type EventStatus = "draft" | "live" | "started" | "ended" | "completed" | "canceled";
type TimeFilter = "past" | "current_future" | "all";
type RangeFilter = {
    "start_date.range_start"?: string;
    "start_date.range_end"?: string;
};
type OrderBy = "start_asc" | "start_desc" | "created_asc" | "created_desc";
type StatusFilter = EventStatus | "all" | readonly EventStatus[];
type EventFilters = {
    name_filter?: string;
    currency_filter?: string;
    order_by?: OrderBy | "name_asc" | "name_desc";
    series_filter?: Strings;
    show_series_parent?: boolean;
    status?: StatusFilter;
    event_group_id?: string;
    collection_id?: string;
    time_filter?: TimeFilter;
    venue_filter?: Strings;
    organizer_filter?: Strings;
    inventory_type_filter?: Strings;
    event_ids_to_exclude?: Strings;
    event_ids?: Strings;
    collection_ids_to_exclude?: Strings;
};
interface EventInput {
    name: Html;
    summary?: string;
    /** @deprecated Use structured content for new descriptions. */
    description?: Html;
    start: EventTime;
    end: EventTime;
    currency: string;
    online_event?: boolean;
    hide_start_date?: boolean;
    hide_end_date?: boolean;
    organizer_id?: string;
    logo_id?: string | null;
    venue_id?: string | null;
    format_id?: string;
    category_id?: string;
    subcategory_id?: string;
    listed?: boolean;
    shareable?: boolean;
    invite_only?: boolean;
    show_remaining?: boolean;
    password?: string;
    capacity?: number;
    is_reserved_seating?: boolean;
    is_series?: boolean;
    show_pick_a_seat?: boolean;
    show_seatmap_thumbnail?: boolean;
    show_colors_in_seatmap_thumbnail?: boolean;
    source?: string;
    locale?: string;
}
interface Organizer extends Resource {
    name: string;
    description?: NullableText;
    long_description?: NullableText;
    logo_id?: string | null;
    logo?: Image;
    url?: string;
    vanity_url?: string | null;
    organization_id?: string;
    website?: string | null;
    disable_marketing_opt_in?: boolean;
    num_past_events?: number;
    num_future_events?: number;
    twitter?: string;
    facebook?: string;
}
/**
 * An event as returned by the resource methods. Related records such as `venue`
 * can be absent until expanded or null when unassigned.
 */
interface Event extends Resource {
    name: Text;
    summary?: string | null;
    description?: NullableText | null;
    impacted_features?: unknown[];
    is_ticket_delivery_delayed?: boolean;
    is_ticket_delivery_pending?: boolean;
    current_status?: number;
    is_protected_event?: boolean;
    language?: string;
    user_id?: string;
    tld?: string;
    style_id?: string;
    slugified_name?: string;
    should_not_index_in_search_engines?: boolean;
    survey_type?: string;
    start: LocalTime;
    end: LocalTime;
    url: string;
    vanity_url?: string | null;
    created: string;
    changed: string;
    published?: string | null;
    status: EventStatus;
    currency: string;
    online_event: boolean;
    organization_id?: string;
    organizer_id?: string;
    organizer?: Organizer | null;
    logo_id?: string | null;
    logo?: Image | null;
    venue_id?: string | null;
    venue?: Venue | null;
    format_id?: string | null;
    format?: Format | null;
    category_id?: string | null;
    category?: Category | null;
    subcategory_id?: string | null;
    subcategory?: Subcategory | null;
    listed?: boolean;
    shareable?: boolean;
    invite_only?: boolean;
    show_remaining?: boolean;
    password?: string;
    capacity?: number | null;
    capacity_is_custom?: boolean;
    has_paid_sales?: boolean;
    tx_time_limit?: string | number;
    bookmark_info?: {
        bookmarked: boolean;
    };
    refund_policy?: string;
    checkout_settings?: {
        country_code?: string;
        currency_code?: string;
        checkout_method?: string;
        offline_settings?: {
            payment_method: string;
            instructions?: string;
        }[];
    };
    hide_start_date?: boolean;
    hide_end_date?: boolean;
    locale?: string;
    is_locked?: boolean;
    privacy_setting?: string;
    is_externally_ticketed?: boolean;
    is_series?: boolean;
    is_series_parent?: boolean;
    series_id?: string | null;
    is_reserved_seating?: boolean;
    show_pick_a_seat?: boolean;
    show_seatmap_thumbnail?: boolean;
    show_colors_in_seatmap_thumbnail?: boolean;
    is_free?: boolean;
    source?: string;
    version?: string | null;
    inventory_type?: string;
    facebook_event_id?: string | null;
    ticket_classes?: TicketClass[];
    ticket_availability?: {
        has_available_tickets: boolean;
        minimum_ticket_price?: Money;
        maximum_ticket_price?: Money;
        available_minimum_ticket_price?: Money | null;
        available_maximum_ticket_price?: Money | null;
        is_sold_out: boolean;
        start_sales_date?: LocalTime;
        waitlist_available?: boolean;
    };
    event_sales_status?: {
        sales_status: string;
        start_sales_date?: LocalTime;
        message?: string;
        message_type?: string;
        message_code?: string;
    };
    music_properties?: {
        age_restriction?: string;
        presented_by?: string;
        door_time?: string;
    };
    external_ticketing?: {
        external_url: string;
        ticketing_provider_name: string;
        is_free: boolean;
        minimum_ticket_price?: Money;
        maximum_ticket_price?: Money;
    };
    basic_inventory_info?: BasicInventoryInfo | null;
    publish_settings?: Record<string, unknown> | null;
    listing_properties?: Record<string, unknown> | null;
    has_digital_content?: boolean | null;
    series_dates?: Array<Pick<Event, "id" | "start" | "end" | "url" | "status" | "locale">>;
}
interface CopyEvent {
    name?: string;
    start_date?: string;
    end_date?: string;
    timezone?: string;
    summary?: string;
}
/**
 * Use an iCalendar recurrence rule with a UTC `DTSTART` and, if present, a UTC
 * `UNTIL`. Express the duration of each occurrence in seconds.
 */
interface ScheduleInput {
    occurrence_duration: number;
    recurrence_rule: string;
}
interface Schedule {
    id: string;
    occurrence_duration: number;
    recurrence_rule: string;
    created_event_ids: string[];
}
type EventListOptions = PageOptions & ReadOptions<"event"> & Exclusive<({
    organization: string;
} & EventFilters) | ({
    venue: string;
    status?: StatusFilter;
    order_by?: OrderBy;
    only_public?: boolean;
} & RangeFilter) | ({
    series: string;
    time_filter?: TimeFilter;
} & RangeFilter)>;
declare class EventsApi extends CollectionService<Event, EventListOptions> {
    /** Only organisation event lists accept a configurable page size. */
    protected endpoint(options: EventListOptions): ListEndpoint;
    /** Retrieve an event with the requested optional relationships in one call. */
    get<const E extends Expand<"event"> | undefined = undefined>(options: Controls & {
        event: string;
        expand?: E;
    }): Promise<EventbriteResult<Expanded<Event, "event", E>>>;
    /** Read the separately hosted event description. */
    description(options: Controls & {
        event: string;
    }): Promise<EventbriteResult<{
        description: string;
    }>>;
    /** Read the parent event for a recurring series. */
    getSeries<const E extends Expand<"event"> | undefined = undefined>(options: Controls & {
        series: string;
        expand?: E;
    }): Promise<EventbriteResult<Expanded<Event, "event", E>>>;
    /** Create a draft. Publication is a separate action. */
    create(options: Controls & {
        organization: string;
        input: EventInput;
    }): Promise<EventbriteResult<Event>>;
    /** Submit only the changes to the event, preserving explicit null values. */
    update(options: Controls & {
        event: string;
        input: Partial<EventInput>;
    }): Promise<EventbriteResult<Event>>;
    /** Schedule occurrences using a recurrence rule and duration in seconds. */
    createSchedule(options: Controls & {
        event: string;
        input: ScheduleInput;
    }): Promise<EventbriteResult<Schedule>>;
    /** Copy an event with optional overrides for the new draft. */
    copy(options: Controls & {
        event: string;
        input?: CopyEvent;
    }): Promise<EventbriteResult<Event>>;
    /** Publish the event once ticketing and listing details are ready. */
    publish(options: Controls & {
        event: string;
    }): Promise<EventbriteResult<{
        published: boolean;
    }>>;
    /** Return the event to draft status. */
    unpublish(options: Controls & {
        event: string;
    }): Promise<EventbriteResult<{
        unpublished: boolean;
    }>>;
    /** Cancel an event without deleting it. */
    cancel(options: Controls & {
        event: string;
    }): Promise<EventbriteResult<{
        canceled: boolean;
    }>>;
    /** Delete the event and retain the provider acknowledgement. */
    delete(options: Controls & {
        event: string;
    }): Promise<EventbriteResult<Deleted>>;
}

interface Costs {
    base_price: Money;
    gross: Money;
    eventbrite_fee: Money;
    payment_fee: Money;
    tax: Money;
    has_gts_tax?: boolean;
    fee_components?: unknown[];
    shipping_components?: unknown[];
    tax_components?: unknown[];
    display_price?: Money;
    display_fee?: Money;
    display_tax?: Money;
    price_before_discount?: Money;
    discount_amount?: Money;
    discount_type?: string;
}
interface Order extends Resource {
    created: string;
    changed: string;
    name?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
    costs?: Costs;
    event_id: string;
    event?: Event | null;
    attendees?: Attendee[] | null;
    time_remaining?: number | null;
    status?: string;
    ticket_buyer_settings?: TicketBuyerSettings;
    merchandise?: unknown;
    concierge?: unknown;
    refund_requests?: Record<string, unknown>[] | null;
    answers?: Record<string, unknown>[] | null;
    survey?: Record<string, unknown> | null;
    survey_responses?: Record<string, unknown>;
    contact_list_preferences?: ContactListPreferences | null;
}
type OrderFilters = {
    status?: "active" | "inactive" | "both" | "all_not_deleted";
    changed_since?: string;
    only_emails?: Strings;
    exclude_emails?: Strings;
};
type RefundReason = "duplicate_order" | "event_cancelled" | "event_not_as_described" | "dissatisfied_with_event" | "no_longer_able_to_attend" | "event_postponed" | "forgot_to_use_discount_or_promo_code" | "purchased_the_wrong_ticket" | "ticket_price_or_taxes_changed" | "other_reason_not_listed" | "refund_within_organizer_policy";
interface RefundInput {
    reason: RefundReason;
    notes?: string;
    send_refund_email?: boolean;
    refund_request_id?: string;
    refund_method?: "original_payment" | "attendee_account_credit" | "donation";
    credit_expiration_period?: "never" | "1_year" | "2_years" | "3_years";
    /**
     * Choose who covers the fee when the policy permits retention. Omitting this
     * field refunds the fee.
     */
    refund_retention_policy_strategy_code?: "retain_fee_to_attendee" | "retain_fee_to_event_creator";
}
interface RefundPolicy {
    refund_retention_policy: "enable_retain_fee" | "no_retain_fee";
    retain_reasons: RefundReason[];
    no_retain_reasons: RefundReason[];
}
type OrderListOptions = PageOptions & ReadOptions<"order"> & Exclusive<({
    organization: string;
} & OrderFilters) | ({
    event: string;
    last_item_seen?: string;
    refund_request_statuses?: Strings;
} & OrderFilters) | {
    user: string;
    changed_since?: string;
    time_filter?: TimeFilter;
}>;
declare class OrdersApi extends CollectionService<Order, OrderListOptions> {
    /** Only event orders support filtering by refund request status. */
    protected endpoint(options: OrderListOptions): ListEndpoint;
    /** Read an order and its requested relationships. */
    get<const E extends Expand<"order"> | undefined = undefined>(options: Controls & {
        order: string;
        expand?: E;
    }): Promise<EventbriteResult<Expanded<Order, "order", E>>>;
    /** Check which fees are retained for a potential refund. */
    getRetentionPolicy(options: Controls & {
        order: string;
        refund_reason_code?: RefundReason;
        total_refund_amount?: string;
    }): Promise<EventbriteResult<RefundPolicy>>;
    /** Submit one refund on an eligible account. Check error even when data is null. */
    refund(options: Controls & {
        order: string;
        input: RefundInput;
    }): Promise<EventbriteResult<null>>;
}

interface Email {
    email: string;
    primary?: boolean;
    verified?: boolean;
}
interface User extends Resource {
    name?: string;
    first_name?: string;
    last_name?: string;
    image_id?: string | null;
    is_public?: boolean;
    emails?: Email[];
}
/** Resolve the current token owner or retrieve a user visible to that account. */
declare class UserApi extends ResourceApi {
    /**
     * Identify the account represented by this client's bearer token.
     *
     * @param options - Optional headers, deadline and cancellation signal.
     *
     * @returns The signed-in user's profile with any available email addresses.
     */
    me(options?: Controls): Promise<EventbriteResult<User>>;
    /**
     * Look up a profile using the current account's permissions.
     *
     * @param options - The Eventbrite user ID and request controls.
     *
     * @returns The profile fields visible to the caller.
     */
    get(options: Controls & {
        user: string;
    }): Promise<EventbriteResult<User>>;
}

interface AttendeeProfile {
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
    addresses?: Partial<Record<"home" | "ship" | "work" | "bill", Address | null>>;
}
interface Answer {
    question_id: string;
    attendee_id?: string;
    question: string;
    type: string;
    answer: string | string[] | null;
}
interface Barcode {
    barcode: string;
    status: "used" | "unused" | "refunded";
    created?: string;
    changed?: string;
    checkin_type?: number;
    is_printed?: boolean;
}
interface Team extends Resource {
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
interface Attendee extends Resource {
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
        location_image?: {
            url: string;
            x: number;
            y: number;
        } | null;
        labels?: string[];
        titles?: string[];
    } | null;
    delivery_method?: "electronic" | "will_call" | "standard_shipping" | "third_party_shipping" | null;
    variant_id?: string | null;
    promotional_code?: Record<string, unknown> | null;
    assigned_number?: string | number | null;
    survey?: Record<string, unknown> | null;
    survey_responses?: Record<string, unknown>;
    contact_list_preferences?: ContactListPreferences | null;
}
type AttendeeFilters = {
    status?: "attending" | "not_attending" | "unpaid";
    attendee_ids?: Strings;
} & ({
    changed_since: string;
    last_item_seen?: string | number;
} | {
    changed_since?: never;
    last_item_seen?: never;
});
interface TeamInput {
    name?: string;
    password?: string;
    preferred_start_time?: string;
}
type AttendeeListOptions = PageOptions & ReadOptions<"attendee"> & Exclusive<({
    event: string;
} & AttendeeFilters) | {
    organization: string;
    status?: "attending" | "not_attending";
    changed_since?: string;
} | {
    event: string;
    team: string;
}>;
declare class AttendeesApi extends CollectionService<Attendee, AttendeeListOptions> {
    /** An incremental filter stays in effect across every page of an export. */
    protected endpoint(options: AttendeeListOptions): ListEndpoint;
    /** Read a single attendee in the context of their event. */
    get<const E extends Expand<"attendee"> | undefined = undefined>(options: Controls & {
        event: string;
        attendee: string;
        expand?: E;
    }): Promise<EventbriteResult<Expanded<Attendee, "attendee", E>>>;
}
type TeamListOptions = PageOptions & {
    event: string;
    term?: string;
};
/**
 * Eventbrite lists team routes in the v3 reference, but the public API can
 * return NOT_FOUND for the path itself. Use attendees.list({ event }) for registrations.
 */
declare class TeamsApi extends CollectionService<Team, TeamListOptions> {
    protected endpoint(options: TeamListOptions): ListEndpoint;
    /** Search one page by name. Pass the same term to stream for a longer search. */
    search(options: TeamListOptions & {
        term: string;
    }): Promise<EventbritePageResult<Team>>;
    /** Read a team in an event. */
    get(options: Controls & {
        event: string;
        team: string;
    }): Promise<EventbriteResult<Team>>;
    /** Use the same event ID in the route and in the required team payload. */
    create(options: Controls & {
        event: string;
        input: TeamInput;
    }): Promise<EventbriteResult<Team>>;
    /** Exchange a team password for its access token. */
    checkPassword(options: Controls & {
        event: string;
        team: string;
        password: string;
    }): Promise<EventbriteResult<{
        token: string;
    }>>;
}

type DiscountType = "coded" | "access" | "public" | "hold";
interface DiscountInput {
    type: DiscountType;
    code?: string;
    amount_off?: string;
    percent_off?: string;
    event_id?: string;
    ticket_class_ids?: readonly string[];
    quantity_available?: number;
    start_date?: string | null;
    start_date_relative?: number | null;
    end_date?: string | null;
    end_date_relative?: number | null;
    ticket_group_id?: string;
    hold_ids?: readonly string[] | null;
}
interface Discount extends Resource {
    type: DiscountType;
    discount_type?: DiscountType;
    buy_quantity?: number | null;
    pay_quantity?: number | null;
    status?: string | null;
    ticket_ids?: string[] | null;
    code?: string;
    amount_off?: string | null;
    percent_off?: string | null;
    event_id?: string | null;
    ticket_class_ids?: string[] | null;
    quantity_available?: number;
    quantity_sold?: number;
    start_date?: string | null;
    start_date_relative?: number | null;
    end_date?: string | null;
    end_date_relative?: number | null;
    ticket_group_id?: string | null;
    hold_ids?: string[] | null;
    event?: Event | null;
    ticket_group?: TicketGroup | null;
    reserved_seating?: Record<string, unknown> | null;
}
type DiscountFilters = {
    type?: DiscountType;
    ticket_group_id?: string;
    order_by?: "code_asc" | "code_desc" | "discount_type_asc" | "discount_type_desc" | "start_asc" | "start_desc";
    hold_ids?: Strings;
} & Exclusive<{
    code?: string;
} | {
    code_filter?: string;
}> & Exclusive<{
    scope: "event";
    event_id: string;
} | {
    scope: "multi_events" | "user";
}>;
type DiscountListOptions = PageOptions & ReadOptions<"discount"> & DiscountFilters & {
    organization: string;
};
declare class DiscountsApi extends CollectionService<Discount, DiscountListOptions> {
    /**
     * Restrict the search to one organisation and the requested discount scope.
     *
     * @param options - Event scope requires an event ID. Exact and approximate
     *     code searches are mutually exclusive.
     *
     * @returns The scoped route, native filters and variable page size policy.
     */
    protected endpoint(options: DiscountListOptions): ListEndpoint;
    /** Read a discount and any requested event, ticket group or seating information. */
    get<const E extends Expand<"discount"> | undefined = undefined>(options: Controls & {
        discount: string;
        expand?: E;
    }): Promise<EventbriteResult<Expanded<Discount, "discount", E>>>;
    /** Define a price reduction or access code for eligible tickets. */
    create(options: Controls & {
        organization: string;
        input: DiscountInput;
    }): Promise<EventbriteResult<Discount>>;
    /** Change only the supplied terms of an existing promotion. */
    update(options: Controls & {
        discount: string;
        input: Partial<DiscountInput>;
    }): Promise<EventbriteResult<Discount>>;
    /** Remove an unused discount and return its identifier and deletion flag. */
    delete(options: Controls & {
        discount: string;
    }): Promise<EventbriteResult<{
        discount_id: string;
        deleted: boolean;
    }>>;
}
interface PriceInput {
    base_price: string;
    country: string;
    scope: {
        type: "organization" | "event" | "ticket_class" | "assortment_plan";
        identifier: string;
    };
    absorb_fees?: boolean;
    absorb_taxes?: boolean;
    payment_type?: "eventbrite" | "authnet" | "paypal";
    channel?: "web" | "atd";
}
interface ItemPricing {
    organizer_share: Money;
    total_fees: Money;
    total_taxes: Money;
    total_price: Money;
}
type FeeFilters = {
    country: string;
    currency: string;
    plan?: "any" | "package1" | "package2";
    payment_type?: "any" | "eventbrite" | "authnet" | "moneris" | "paypal" | "google" | "manual" | "free" | "offline" | "cash" | "check" | "invoice";
    channel?: "any" | "atd" | "web";
    item_type?: "any" | "ticket" | "product";
};
interface FeeRate {
    fixed?: Money;
    maximum?: Money | null;
    minimum?: Money | null;
    country: string;
    currency: string;
    fee_name: string;
    plan?: string;
    payment_type?: string;
    channel?: string;
    item_type?: string;
    percent: string;
}
type PricingListOptions = PageOptions & FeeFilters;
declare class PricingApi extends CollectionService<FeeRate, PricingListOptions> {
    /** Keep the trailing slash used by the existing client on fee rate reads. */
    protected endpoint(options: PricingListOptions): ListEndpoint;
    /** Look up one page of fees. Use list, iterate or stream with the same filters. */
    feeRates(options: PricingListOptions): Promise<EventbritePageResult<FeeRate>>;
    /**
     * Estimate the fees and taxes for one item before a sale.
     *
     * @param options - Base price in minor units, country, scope and request controls.
     *
     * @returns The buyer total, fees, taxes and organiser share.
     *
     * @example
     * const { data, error } = await client.pricing.calculate({
     *     input: {
     *         base_price: "AUD,2500",
     *         country: "AU",
     *         scope: { type: "event", identifier: eventId },
     *     },
     * });
     */
    calculate(options: Controls & {
        input: PriceInput;
    }): Promise<EventbriteResult<ItemPricing>>;
}
interface Balance {
    currency: string;
    event_id: string;
    latest_order_id?: string;
    latest_timestamp?: string;
    organization_id: string;
    value: number;
}
declare class BalanceApi extends ResourceApi {
    /**
     * Request the remaining balance. Eventbrite specifies a separate balance
     * host, an SOA token and event.billing.payouts_summary permission.
     */
    get(options: Controls & {
        organization: string;
        event: string;
    }): Promise<EventbriteResult<{
        balance: Balance;
    }>>;
}
/** Select events with `event_ids` and encode ticket or currency filters as JSON in `filter_by`. */
type ReportFilters = {
    event_ids: Strings;
    event_status?: "all" | "live" | "ended";
    start_date?: string;
    end_date?: string;
    filter_by?: string;
    group_by?: "payment_method" | "payment_method_application" | "ticket" | "ticket_application" | "currency" | "event_currency" | "reserved_section" | "event" | "event_ticket" | "event_application" | "country" | "city" | "state" | "source" | "zone" | "location" | "access_level" | "device_name" | "sales_channel_lvl_1" | "sales_channel_lvl_2" | "sales_channel_lvl_3" | "delivery_method";
    period?: number;
    date_facet?: "fifteen" | "hour" | "day" | "event_day" | "week" | "month" | "year" | "none";
    timezone?: string;
};
/** Report returned by the legacy user-scoped endpoints. */
interface Report<Totals> {
    timezone: string;
    event_ids: string[];
    data: {
        date: string;
        date_localized: string;
        topics?: unknown;
        totals: Totals;
    }[];
}
interface SalesTotals {
    currency: string;
    gross: number;
    net: number;
    quantity: number;
    fees: number;
    royalty: number;
}
interface AttendeeTotals {
    num_attendees: number;
    num_orders: number;
}
/** Totals on organisation sales reports use decimal strings in the reported currency. */
interface OrganizationSalesTotals {
    currency: string;
    gross: string;
    net: string;
    fees: string;
    quantity: number;
}
/** A group such as an event, ticket type or currency, with its own aggregate fields. */
type ReportTopic<Totals> = Totals & {
    id: number | string;
    name: string;
    geometry?: {
        type: string;
        coordinates: number[];
    };
};
/** Organisation reports include whole-period aggregates even when no rows match. */
interface OrganizationReport<Totals> {
    timezone: string | null;
    event_ids: string[];
    /** Currency-grouped sales omit combined totals. Read topic_totals instead. */
    totals?: Totals;
    topic_totals: ReportTopic<Totals>[];
    data: {
        /** Eventbrite omits both timestamps when date_facet is "none". */
        date?: string;
        date_localized?: string;
        topics: ReportTopic<Totals>[];
        totals?: Totals;
    }[];
}
type OrganizationReportOptions = Controls & ReportFilters & {
    organization: string;
};
type LegacyReportOptions = Controls & ReportFilters & {
    organization?: never;
};
declare class ReportsApi extends ResourceApi {
    /**
     * Aggregate sales for events owned by an organisation.
     *
     * @example
     * const report = await client.reports.sales({
     *     organization: organizationId,
     *     event_ids: [eventId],
     *     group_by: "currency",
     * });
     */
    sales(options: OrganizationReportOptions): Promise<EventbriteResult<OrganizationReport<OrganizationSalesTotals>>>;
    /**
     * Read a sales report using the legacy user endpoint.
     * @deprecated Pass organization to use the organisation report.
     */
    sales(options: LegacyReportOptions): Promise<EventbriteResult<Report<SalesTotals>>>;
    /** Compare registrations and orders across an organisation's events. */
    attendees(options: OrganizationReportOptions): Promise<EventbriteResult<OrganizationReport<AttendeeTotals>>>;
    /**
     * Read an attendance report using the legacy user endpoint.
     * @deprecated Pass organization to use the organisation report.
     */
    attendees(options: LegacyReportOptions): Promise<EventbriteResult<Report<AttendeeTotals>>>;
}

interface DisplayInput {
    show_start_date?: boolean;
    show_end_date?: boolean;
    show_start_end_time?: boolean;
    show_timezone?: boolean;
    show_map?: boolean;
    show_remaining?: boolean;
    show_organizer_facebook?: boolean;
    show_organizer_twitter?: boolean;
    show_facebook_friends_going?: boolean;
    terminology?: "tickets_vertical" | "endurance_vertical";
}
interface DisplaySettings extends DisplayInput {
    resource_uri?: string;
}
declare class DisplaySettingsApi extends ResourceApi {
    /** Inspect event listing visibility and terminology. */
    get(options: Controls & {
        event: string;
    }): Promise<EventbriteResult<DisplaySettings>>;
    /** Change the supplied display flags for this event listing. */
    update(options: Controls & {
        event: string;
        input: DisplayInput;
    }): Promise<EventbriteResult<DisplaySettings>>;
}
type Purpose = "listing" | "digital_content";
type TextData = {
    body: {
        text: string;
        alignment?: "left" | "right" | "center";
    };
};
type ContentOptions = PageOptions & {
    event: string;
    purpose?: Purpose;
};
type ModuleInput = {
    layout?: "image_left" | "image_top" | "image_grid" | "carousel" | "grid";
    semantic_purpose?: string;
    timed_display?: {
        absolute_start_utc: string;
        absolute_end_utc?: string;
    } | {
        relative_start: number;
        relative_end?: number;
    };
} & ({
    type: "text";
    data: TextData;
} | {
    type: "image";
    data: {
        image: {
            image_id: string;
        };
        caption?: TextData;
    };
} | {
    type: "video";
    data: {
        video: {
            url: string;
            display_size?: "large";
        };
        caption?: TextData;
    };
});
interface ContentInput {
    modules: ModuleInput[];
    access_type?: "private" | "public";
    publish?: boolean;
    purpose?: Purpose;
}
type ContentModule = {
    id: string;
    layout?: string | null;
    display_restrictions?: unknown[];
    semantic_purpose?: string;
    timed_display?: {
        absolute_start_utc?: string;
        absolute_end_utc?: string;
        relative_start?: number;
        relative_end?: number;
    } | null;
    resource_uris?: Record<string, string>;
} & ({
    type: "text";
    data: TextData & {
        display_restrictions?: unknown[];
    };
} | {
    type: "image";
    data: {
        image: {
            image_id: string;
            alt?: string;
            display_size?: string;
            corner_style?: string;
        };
        caption?: TextData;
    };
} | {
    type: "video";
    data: {
        video: {
            embed_url: string;
            url?: string;
            thumbnail_url?: string;
            display_size?: string;
        };
        caption?: TextData;
    };
});
interface ContentPage {
    access_type?: "private" | "public" | "not-apply";
    modules: ContentModule[];
    widgets?: unknown[];
    page_version_number: string;
    has_autogenerated_content?: boolean;
    hide_virtual_venue_content?: boolean;
    pagination?: Pagination;
    purpose: Purpose;
    resource_uris?: Record<string, string>;
}
/** A content page includes its version and access settings alongside its modules. */
declare class StructuredContentApi extends ResourceApi {
    /** Read the published listing, or use `purpose: "digital_content"` for the online page. */
    published(options: ContentOptions): Promise<EventbriteResult<ContentPage>>;
    /** Read the current draft and its `page_version_number` before replacing content. */
    working(options: ContentOptions): Promise<EventbriteResult<ContentPage>>;
    /**
     * Replace the modules on a versioned event page.
     *
     * @param options - Event, current draft version and the full set of modules
     *     to retain. Include `publish: true` to publish them.
     *
     * @returns The saved page and new version, or a service error. If the
     *     version is stale, read the working copy before merging changes.
     *
     * @example
     * const { data, error } = await client.structuredContent.working({ event });
     * if (!error) await client.structuredContent.set({
     *     event,
     *     version: data.page_version_number,
     *     input: {
     *         modules: [{ type: "text", data: { body: { text: "Doors at 7" } } }],
     *         publish: false,
     *     },
     * });
     */
    set(options: Controls & {
        event: string;
        version: number | string;
        input: ContentInput;
    }): Promise<EventbriteResult<ContentPage>>;
}
type TextScope = {
    event_id?: string;
    venue_id?: string;
};
type TextOverridesInput = TextScope & {
    locale?: string;
    strings: {
        text_code: string;
        message?: string;
        message_code?: string;
    }[];
};
interface TextOverride {
    text_code: string;
    message?: string;
    message_code?: string | null;
    default_message: string;
    message_type: string;
}
/** Resolved strings with the locale and resource identifiers returned by Eventbrite. */
interface TextOverrides {
    strings: TextOverride[];
    locale: string;
    event_id: string | null;
    venue_id: string | null;
}
declare class TextOverridesApi extends ResourceApi {
    /** Resolve text codes in a locale, optionally scoped to an event or venue. */
    get(options: Controls & TextScope & {
        organization: string;
        text_codes: Strings;
        locale: string;
    }): Promise<EventbriteResult<TextOverrides>>;
    /** Apply replacement messages to the selected organisation, event or venue. */
    create(options: Controls & {
        organization: string;
        input: TextOverridesInput;
    }): Promise<EventbriteResult<TextOverrides>>;
}

interface Organization extends Resource {
    name: string;
    image_id?: string | null;
    created?: string;
    parent_id?: string | null;
    locale?: string | null;
    vertical?: "Default" | "Music";
}
interface Role extends Resource {
    organization_id: string;
    name: string;
    description: string;
    permissions?: string[];
    immutable?: boolean;
    grantable?: boolean;
    deletable?: boolean;
    permission_type?: "user" | "event";
    is_event_scoped?: boolean;
    is_temp_staff_role?: boolean;
}
interface Member {
    _type?: string;
    role_summary?: string;
    immutable?: boolean;
    user_id?: string;
    user?: User;
    roles?: Role[];
    grants?: {
        id: string;
        grantee_id: string;
        grantee_type: string;
        role_id: string;
        user_id: string;
        organization_id?: string;
        event_id?: string;
        entity_type?: string;
        entity_id?: string | null;
    }[];
}
type OrganizationListOptions = PageOptions & {
    user?: string;
};
/** List the current user's organisations or select another visible account by user ID. */
declare class OrganizationsApi extends CollectionService<Organization, OrganizationListOptions> {
    /** Treat an omitted user as the account bound to this client. */
    protected endpoint(options: OrganizationListOptions): ListEndpoint;
}
type MemberListOptions = PageOptions & {
    organization: string;
};
/** Inspect membership, roles and grants disclosed by the selected organisation. */
declare class MembersApi extends CollectionService<Member, MemberListOptions> {
    /** Use the organisation ID, which is distinct from a public organiser profile ID. */
    protected endpoint(options: MemberListOptions): ListEndpoint;
}
type RoleListOptions = PageOptions & {
    organization: string;
    page?: never;
    limit?: never;
};
/** List the permissions assigned to roles in one organisation. */
declare class RolesApi extends CollectionService<Role, RoleListOptions> {
    /** Roles use continuation tokens and may omit the total number of records. */
    protected endpoint(options: RoleListOptions): ListEndpoint;
}

interface QuestionInput {
    question: Html;
    required?: boolean;
    type: "checkbox" | "dropdown" | "text" | "paragraph" | "radio" | "waiver";
    respondent?: "ticket_buyer" | "attendee";
    waiver?: string;
    choices?: {
        answer: Html;
        quantity_available?: number;
    }[];
    ticket_classes?: {
        id: string;
    }[];
    parent_id?: string;
    parent_choice_id?: string;
    display_answer_on_order?: boolean;
}
type DefaultQuestionInput = Partial<QuestionInput> & {
    canned_type: string;
    required: boolean;
};
interface Question extends Resource {
    question: Text;
    required: boolean;
    type: string;
    respondent?: string;
    status?: string;
    collect_before_payment?: boolean | null;
    enable_sms_marketing_consent?: boolean | null;
    waiver?: string;
    choices?: {
        id: string;
        answer: Text;
        quantity_available?: number;
        quantity_sold?: number;
        low_stock?: number;
        subquestion_ids?: string[];
    }[];
    ticket_classes?: {
        id: string;
        name: string;
    }[];
    parent_id?: string;
    parent_choice_id?: string;
    display_answer_on_order?: boolean;
    sorting?: number | null;
    include?: boolean;
    editable?: boolean;
    group_id?: string;
    group_display_header?: string;
    default_value?: string | null;
}
/** A built-in field can have a null label and type on reads and writes. */
interface DefaultQuestion extends Omit<Question, "question" | "type"> {
    question: Text | null;
    type: string | null;
}
type QuestionOptions = Controls & {
    event: string;
    question: string;
};
type ListQuestionsOptions = PageOptions & {
    event: string;
    as_owner?: boolean;
};
type ListDefaultQuestionsOptions = PageOptions & {
    event: string;
    include_all?: boolean;
};
declare class QuestionsApi extends CollectionService<Question, ListQuestionsOptions> {
    /** Request the organiser's view of custom questions with `as_owner`. */
    protected endpoint(options: ListQuestionsOptions): ListEndpoint;
    /** Resolve a custom question and any answer choices or ticket restrictions. */
    get(options: QuestionOptions): Promise<EventbriteResult<Question>>;
    /**
     * Add a custom question to a registration form.
     *
     * @param options - Event ID, prompt, input type and optional answer rules.
     *
     * @returns The saved question with its assigned ID, or a service error.
     *
     * @example
     * await client.questions.create({
     *     event,
     *     input: {
     *         question: { html: "What is your preferred name?" },
     *         type: "text",
     *         respondent: "attendee",
     *     },
     * });
     */
    create(options: Controls & {
        event: string;
        input: QuestionInput;
    }): Promise<EventbriteResult<Question>>;
    /** Remove a custom question from this event's registration form. */
    delete(options: QuestionOptions): Promise<EventbriteResult<Deleted>>;
}
/** Keep the previously observed plural route for individual built-in questions. */
declare class DefaultQuestionsApi extends CollectionService<Question, ListDefaultQuestionsOptions> {
    /** Set `include_all` to include built-in fields absent from the current form. */
    protected endpoint(options: ListDefaultQuestionsOptions): ListEndpoint;
    /** Look up a built-in field by ID. Use the list to read its label and input type. */
    get(options: QuestionOptions): Promise<EventbriteResult<DefaultQuestion>>;
    /** Enable a built-in field by `canned_type`. Include the required flag. */
    create(options: Controls & {
        event: string;
        input: DefaultQuestionInput;
    }): Promise<EventbriteResult<DefaultQuestion>>;
    /** Change registration rules and return the updated field. */
    update(options: QuestionOptions & {
        input: Partial<DefaultQuestionInput>;
    }): Promise<EventbriteResult<DefaultQuestion>>;
    /** Remove a built-in field from this event's registration form. */
    delete(options: QuestionOptions): Promise<EventbriteResult<Deleted>>;
}

type WebhookAction = "attendee.checked_in" | "attendee.checked_out" | "attendee.updated" | "event.created" | "event.published" | "event.updated" | "event.unpublished" | "order.placed" | "order.refunded" | "order.updated" | "organizer.updated" | "ticket_class.created" | "ticket_class.deleted" | "ticket_class.updated" | "venue.updated";
interface WebhookInput {
    endpoint_url: string;
    actions?: readonly WebhookAction[] | string;
    event_id?: string;
}
interface Webhook extends Resource {
    endpoint_url: string;
    actions: WebhookAction[];
    event_id?: string | null;
    user_id?: string;
    created: string;
}
/**
 * The incoming JSON shape before validation. Treat `api_url` as untrusted. Verify
 * the intended resource and account before fetching its data.
 */
interface WebhookNotification {
    api_url: string;
    config: {
        action: WebhookAction;
        user_id?: string;
        webhook_id?: string;
        endpoint_url?: string;
    };
}
type WebhookListOptions = PageOptions & {
    organization: string;
};
/** Manage subscriptions without following URLs in incoming notifications. */
declare class WebhooksApi extends CollectionService<Webhook, WebhookListOptions> {
    /** Scope subscription reads to the organisation that owns them. */
    protected endpoint(options: WebhookListOptions): ListEndpoint;
    /**
     * Register a callback for an organisation or a single event.
     *
     * @param options - Owning organisation and callback details. Supply
     *     `input.event_id` to restrict deliveries to one event.
     *
     * @returns The subscription with the ID needed to remove it later.
     *
     * @example
     * const hook = await client.webhooks.create({
     *     organization,
     *     input: {
     *         endpoint_url: "https://example.org/webhooks/eventbrite",
     *         actions: ["attendee.updated", "order.placed"],
     *     },
     * });
     */
    create(options: Controls & {
        organization: string;
        input: WebhookInput;
    }): Promise<EventbriteResult<Webhook>>;
    /**
     * Stop deliveries for a registered callback.
     *
     * @param options - The webhook ID returned at registration and request controls.
     *
     * @returns The acknowledgement, including a deletion flag when supplied.
     */
    delete(options: Controls & {
        webhook: string;
    }): Promise<EventbriteResult<{
        deleted?: boolean;
    }>>;
}

/**
 * Read app credentials for OAuth without validating secrets at import time.
 * An API client using only a private token does not need the app key.
 *
 * @returns The app key and any optional credentials present on the server.
 *
 * @throws {TypeError} If the application key is missing or blank.
 */
declare const keys: () => EventbriteKeys;

interface OAuthConfig extends TransportOptions {
    /** The app API key. When supplied, no environment defaults are read. */
    clientId?: string;
    /** Server only. Required solely to redeem an authorization code. */
    clientSecret?: string;
}
/**
 * One authorisation attempt. Store this record in the initiating user's session
 * and consume it once when handling the callback.
 */
interface Authorization {
    url: string;
    state: string;
    redirectUri: string;
    responseType: "code" | "token";
}
/**
 * A sensitive grant. Pass `access_token` to `createClient` and interpret
 * `expires_in` as seconds when supplied.
 */
interface OAuthToken {
    access_token: string;
    token_type?: string;
    expires_in?: number;
}
interface OAuthClient {
    /**
     * Build a consent URL with a fresh state value.
     *
     * @param redirectUri - The registered callback URL, including any fixed query
     *     parameters.
     * @param responseType - Use `code` for server exchange or `token` for an
     *     implicit grant.
     *
     * @returns The URL and one-time state to save before redirecting the user.
     *
     * @throws {TypeError} If the redirect is insecure or includes credentials, a
     *     fragment or reserved parameters.
     *
     * @example
     * const attempt = oauth.authorize(redirectUri, "code");
     * await session.save(attempt);
     * return Response.redirect(attempt.url);
     */
    authorize: (redirectUri: string, responseType?: Authorization["responseType"]) => Authorization;
    /**
     * Verify the destination, state and grant type before accepting a callback.
     *
     * @param callback - The full callback URL, including the fragment for
     *     implicit grants.
     * @param expected - The one-time attempt retrieved from the initiating user's
     *     session.
     * @param signal - Optional cancellation signal for the token request.
     *
     * @returns The account's access token and any provider-supplied type and
     *     lifetime.
     *
     * @throws {TypeError} If a URL is malformed or code exchange lacks a secret.
     * @throws {EventbriteError} If validation fails, consent is denied or the
     *     provider rejects the grant.
     *
     * @example
     * const attempt = await session.takeAuthorization();
     * const grant = await oauth.complete(request.url, attempt);
     * const client = createClient({ token: grant.access_token });
     *
     * @remarks Consume the saved attempt once. Never reconstruct it from callback
     *     parameters.
     */
    complete: (callback: string | URL, expected: Authorization, signal?: AbortSignal) => Promise<OAuthToken>;
    /**
     * Redeem a code server-side after independent callback validation.
     *
     * @param code - The unused code received after consent.
     * @param redirectUri - The exact redirect URI sent when requesting the code.
     * @param signal - Optional cancellation signal for the token request.
     *
     * @returns The account's access token and any provider-supplied type and
     *     lifetime.
     *
     * @throws {TypeError} If the code, secret or redirect URI is invalid.
     * @throws {EventbriteError} If the exchange fails or returns a malformed
     *     grant.
     *
     * @example
     * const grant = await oauth.exchangeCode(verifiedCode, redirectUri);
     *
     * @remarks Prefer `complete` for a browser callback. Direct exchange assumes
     *     the caller already verified the state and redirect.
     */
    exchangeCode: (code: string, redirectUri: string, signal?: AbortSignal) => Promise<OAuthToken>;
}
/**
 * Create a client for Eventbrite's authorisation code and implicit flows.
 *
 * @param config - App credentials and network settings. An explicit `clientId`
 *     disables environment defaults for both credentials.
 *
 * @returns Helpers to start authorisation, validate callbacks and exchange codes.
 *
 * @throws {TypeError} If no valid client ID is configured.
 * @throws {RangeError} If the request timeout is invalid.
 *
 * @example
 * const oauth = createOAuth();
 * const attempt = oauth.authorize("https://example.com/oauth/callback");
 * await session.save(attempt);
 * return Response.redirect(attempt.url);
 *
 * @remarks Configure a client secret only on the server. The implicit flow
 *     requires the app ID alone.
 */
declare const createOAuth: (config?: OAuthConfig) => OAuthClient;

/** Resource methods and raw requests bound to one account. */
interface EventbriteClient {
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
declare const createClient: (config?: SdkConfig) => EventbriteClient;
type Sdk = EventbriteClient;

export { AttendeesApi, BalanceApi, CapacityApi, CategoriesApi, DefaultQuestionsApi, DiscountsApi, DisplaySettingsApi, EventbriteError, EventsApi, FormatsApi, InventoryTiersApi, MembersApi, OrdersApi, OrganizationsApi, PricingApi, QuestionsApi, ReportsApi, RolesApi, SeatMapsApi, StructuredContentApi, SubcategoriesApi, TeamsApi, TextOverridesApi, TicketBuyerSettingsApi, TicketClassesApi, TicketGroupsApi, UserApi, VenuesApi, WebhooksApi, createClient, createOAuth, failure, isEventbriteFailure, keys, media, toResult, unwrapEventbritePageResult, unwrapEventbriteResult };
export type { Address, AddressInput, Answer, ArgumentErrors, Attendee, AttendeeFilters, AttendeeListOptions, AttendeeProfile, AttendeeTotals, Authorization, Balance, Barcode, BasicInventoryInfo, CapacityInput, CapacityTier, Category, CompleteUploadOptions, ContactListPreferences, ContentInput, ContentModule, ContentOptions, ContentPage, Controls, CopyEvent, Costs, CropMask, DefaultQuestion, DefaultQuestionInput, Deleted, Discount, DiscountFilters, DiscountInput, DiscountListOptions, DisplayInput, DisplaySettings, Email, Event, EventFilters, EventInput, EventListOptions, EventStatus, EventTime, EventbriteAuth, EventbriteClient, SdkConfig as EventbriteClientOptions, EventbriteCollection, EventbriteCollectionResult, EventbriteFailure, EventbriteKeys, EventbritePage, EventbritePageMeta, EventbritePageResult, EventbriteResult, EventbriteSuccess, Expand, Expanded, ExpansionPath, ExpansionResource, FeeFilters, FeeRate, Format, GetMediaOptions, Hold, HoldInput, Html, HttpMethod, Image, ImageType, InventoryInput, InventoryTier, InventoryUpdate, ItemPricing, JSONRequest, ListDefaultQuestionsOptions, ListInventoryTiersOptions, ListQuestionsOptions, ListSeatMapsOptions, ListTicketClassesOptions, ListTicketGroupsOptions, ListVenuesOptions, LocalTime, MediaApi, Member, MemberListOptions, ModuleInput, Money, NullableText, OAuthClient, OAuthConfig, OAuthToken, Order, OrderFilters, OrderListOptions, Organization, OrganizationListOptions, OrganizationReport, OrganizationReportOptions, OrganizationSalesTotals, Organizer, PageOptions, PageQuery, Pagination, PaginationOptions, PrepareUploadOptions, PriceInput, PricingListOptions, Query, QueryValue, Question, QuestionInput, RawOptions, ReadOptions, RefundInput, RefundPolicy, RefundReason, Report, ReportFilters, ReportTopic, RequestOptions, Resource, ResponseType, Role, RoleListOptions, SalesTotals, Schedule, ScheduleInput, Sdk, SdkConfig, SeatMap, Strings, Subcategory, Team, TeamInput, TeamListOptions, Text, TextOverride, TextOverrides, TextOverridesInput, TicketBuyerInput, TicketBuyerSettings, TicketClass, TicketGroup, TicketGroupInput, TicketInput, TicketVariant, TicketsForSaleOptions, TimeFilter, TransportOptions, UploadInstructions, UploadOptions, User, Venue, VenueInput, Webhook, WebhookAction, WebhookInput, WebhookListOptions, WebhookNotification };
