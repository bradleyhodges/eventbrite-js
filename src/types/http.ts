import type { Fetch } from "ofetch";
import type { Strings } from "./common";

export interface TransportOptions {
    /** Per-attempt timeout in milliseconds. Defaults to 15,000. */
    timeoutMs?: number;
    /** A trusted Fetch implementation for testing or custom networking. */
    fetch?: Fetch;
}

export type QueryValue =
    | string
    | number
    | boolean
    | readonly (string | number)[]
    | undefined;
export type Query = Record<string, QueryValue>;

/**
 * Per-call filters and expansions. Use the API's snake-case names even when
 * reading camel-case resource properties.
 */
export interface RequestOptions<Filters extends Query = Query> {
    /** API field names. Arrays become comma-separated values and undefined keys are omitted. */
    query?: Filters;
    /** A v1 list or a v2 map indexed by resource type. */
    expand?: Strings | Record<string, Strings>;
    /** Extra headers. The client controls Accept and Authorization. */
    headers?: HeadersInit;
    /** Cancels both the active request and any pending retry delay. */
    signal?: AbortSignal | null;
}

export type RawOptions = RequestOptions & Pick<RequestInit, "method" | "body">;

/**
 * Call a relative v3 route directly and keep the original JSON field names.
 *
 * @param apiPath - A path beginning with `/`, relative to the versioned API root.
 * @param options - Defaults to GET. For writes supply a serialised body and
 *                  matching content type.
 *
 * @returns Parsed JSON or `undefined` for an empty response. The caller's generic
 *          type is unchecked.
 *
 * @throws {TypeError} If the path is unsafe or the query contains credential
 *                     parameters.
 * @throws {EventbriteError} If the call fails or a non-empty success body
 *                           contains invalid JSON.
 */
export type JSONRequest = <T = unknown>(
    apiPath: string,
    options?: RawOptions,
) => Promise<T>;

export type PageQuery = {
    continuation?: string;
    page?: number;
    page_size?: number;
};

export type ListOptions<Filters extends Query = PageQuery> = RequestOptions<
    Filters & PageQuery
>;

export interface Pagination {
    objectCount?: number;
    pageNumber?: number;
    pageSize?: number;
    pageCount?: number;
    continuation?: string | null;
    hasMoreItems?: boolean;
}

/**
 * A named collection with optional paging metadata. A response without
 * `pagination` ends automatic iteration.
 */
export type Page<Key extends string, Item> = Record<Key, Item[]> & {
    pagination?: Pagination;
    locale?: string;
};

export interface Resource {
    id: string;
    resourceUri?: string;
    _type?: string;
}

export interface Html {
    html: string;
}

export interface Text extends Html {
    text: string;
}
