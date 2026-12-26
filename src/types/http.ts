import type { Strings } from "./common";

export interface TransportOptions {
    /** Per-attempt timeout in milliseconds. Defaults to 15,000. */
    timeoutMs?: number;
    /** A trusted Fetch implementation for testing or custom networking. */
    fetch?: typeof globalThis.fetch;
    /** Optional identifier appended to the SDK User-Agent (e.g. "my-app/1.0.0"). */
    userAgentSuffix?: string;
}

export type HttpMethod =
    | "DELETE"
    | "GET"
    | "HEAD"
    | "OPTIONS"
    | "PATCH"
    | "POST"
    | "PUT";

export type ResponseType = "arrayBuffer" | "blob" | "json" | "raw" | "text";

export type QueryValue =
    | string
    | number
    | boolean
    | readonly (string | number | boolean)[]
    | null
    | undefined;
export type Query = Record<string, QueryValue>;

/**
 * Request controls shared by services and custom requests. Eventbrite field
 * names stay as supplied, including filters with dotted names.
 */
export interface RequestOptions<Filters extends Query = Query> {
    /** Arrays become comma-separated values. Null and undefined values are omitted. */
    params?: Filters;
    /** A v1 list or a v2 map indexed by resource type. */
    expand?: Strings | Record<string, Strings>;
    /** Extra headers. Authentication belongs to the client. */
    headers?: RequestInit["headers"];
    /** Cancels both the active request and any pending retry delay. */
    signal?: AbortSignal | null;
    /** Override the per-attempt deadline for this request only. */
    timeoutMs?: number;
}

export interface RawOptions extends RequestOptions {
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
export interface JSONRequest {
    (
        method: HttpMethod,
        path: string,
        options: RawOptions & { responseType: "raw" },
    ): Promise<Response>;
    (
        method: HttpMethod,
        path: string,
        options: RawOptions & { responseType: "text" },
    ): Promise<string>;
    (
        method: HttpMethod,
        path: string,
        options: RawOptions & { responseType: "blob" },
    ): Promise<Blob>;
    (
        method: HttpMethod,
        path: string,
        options: RawOptions & { responseType: "arrayBuffer" },
    ): Promise<ArrayBuffer>;
    <T = unknown>(
        method: HttpMethod,
        path: string,
        options?: RawOptions,
    ): Promise<T>;
}

export type PageQuery = {
    continuation?: string;
    page?: number;
    page_size?: number;
};

export interface Pagination {
    object_count?: number;
    page_number?: number;
    page_size?: number;
    page_count?: number;
    continuation?: string | null;
    has_more_items?: boolean | null;
}

export interface Resource {
    id: string;
    resource_uri?: string;
    _type?: string;
}

export interface Html {
    html: string;
}

export interface Text extends Html {
    text: string;
}

/** An unconfigured description can have null values for both representations. */
export interface NullableText {
    text: string | null;
    html: string | null;
}
