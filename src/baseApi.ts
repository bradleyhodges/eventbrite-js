import { EventbriteError, isRecord, toEventbriteError } from "./errors";
import { type ExpansionResource, validateExpand } from "./expansions";
import {
    collectPages,
    type PageOptions,
    type PageSize,
    type PaginationOptions,
    pageQuery,
    paginate,
    parsePage,
    streamPages,
} from "./pagination";
import {
    type EventbriteCollectionResult,
    type EventbritePage,
    type EventbritePageResult,
    failure,
} from "./result";
import type {
    Deleted,
    JSONRequest,
    Query,
    QueryValue,
    RequestOptions,
} from "./types";

export interface ListEndpoint {
    path: string;
    key: string;
    params?: Query;
    size?: PageSize;
    kind?: ExpansionResource;
}

// A union alone permits combining keys from different scopes in an object literal
type Keys<T> = T extends unknown ? keyof T : never;
export type Exclusive<T, K extends PropertyKey = Keys<T>> = T extends unknown
    ? T & Partial<Record<Exclude<K, keyof T>, never>>
    : never;

const controls = new Set([
    "headers",
    "signal",
    "timeoutMs",
    "expand",
    "page",
    "continuation",
    "limit",
    "maxPages",
]);

/**
 * Select provider query parameters for one route.
 *
 * @param options - The caller's filters, route selectors and request controls.
 * @param scope - Keys already used to choose or build the path.
 * @param allowed - Filter names this route accepts in the query string.
 *
 * @throws {EventbriteError} If a supplied filter belongs to another route or is unknown.
 */
export const filters = (
    options: object,
    scope: readonly string[],
    allowed: readonly string[] = [],
): Query => {
    const params: Query = {};
    for (const [key, value] of Object.entries(options)) {
        if (value === undefined || controls.has(key) || scope.includes(key))
            continue;
        if (!allowed.includes(key)) throw new EventbriteError("INVALID_FILTER");
        params[key] = value as QueryValue;
    }
    return params;
};

/** Whitelist request controls even when a JavaScript caller passes raw fetch options. */
const controlsFor = (
    { headers, signal, timeoutMs, expand }: RequestOptions,
    kind?: ExpansionResource,
): RequestOptions => {
    validateExpand(kind, expand);
    return { headers, signal, timeoutMs, expand };
};

/** Validate the resource envelope without traversing signed fields or expanded records. */
const resource = <T>(value: unknown): T => {
    if (!isRecord(value)) throw new EventbriteError("INVALID_RESPONSE");
    return value as T;
};

/** Shared wire conventions. Services own the route, filters and body of each operation. */
export class BaseApi {
    readonly #request: JSONRequest;

    constructor(request: JSONRequest) {
        this.#request = request;
    }

    async get<T>(
        route: string,
        options: RequestOptions = {},
        params?: Query,
        kind?: ExpansionResource,
    ): Promise<T> {
        return resource<T>(
            await this.#request("GET", route, {
                ...controlsFor(options, kind),
                params,
            }),
        );
    }

    async post<T>(
        route: string,
        body: object | undefined,
        options: RequestOptions = {},
        kind?: ExpansionResource,
    ): Promise<T> {
        return resource<T>(
            await this.#request("POST", route, {
                ...controlsFor(options, kind),
                body,
            }),
        );
    }

    /** Refunds and ticket group replacements can succeed without a response body. */
    async submit(
        route: string,
        body: object,
        options: RequestOptions = {},
    ): Promise<null> {
        await this.#request("POST", route, { ...controlsFor(options), body });
        return null;
    }

    async remove<T = Deleted>(
        route: string,
        options: RequestOptions = {},
    ): Promise<T> {
        return resource<T>(
            await this.#request("DELETE", route, controlsFor(options)),
        );
    }

    /** Parse the native collection directly. Only the public method converts failures to results. */
    async list<T>(
        endpoint: ListEndpoint,
        options: PageOptions & RequestOptions,
    ): Promise<EventbritePage<T>> {
        const { path, key, params, size, kind } = endpoint;
        const requestControls = controlsFor(options, kind);
        const position = pageQuery(options, size);
        const result = await this.#request("GET", path, {
            ...requestControls,
            params: { ...params, ...position },
        });

        // Validate against the position sent even if the caller has since reused the options
        return parsePage<T>(result, key, position, size);
    }
}

/** All services on an account reuse the same authenticated transport. */
export abstract class ResourceApi {
    protected readonly api: BaseApi;
    constructor(api: BaseApi) {
        this.api = api;
    }
}

type Arguments<P> =
    Record<never, never> extends P ? [options?: P] : [options: P];

/** Each collection specifies only its supported scope, filters and native envelope. */
export abstract class CollectionService<
    T,
    P extends PageOptions,
> extends ResourceApi {
    protected abstract endpoint(options: P): ListEndpoint;

    /** Fetch one page. The count is the provider's total across all matching pages. */
    async list(...[options]: Arguments<P>): Promise<EventbritePageResult<T>> {
        try {
            const input = options ?? ({} as P);
            return await this.api.list<T>(this.endpoint(input), input);
        } catch (error) {
            return failure(error);
        }
    }

    /**
     * Collect the requested pages in order, buffering every row in memory.
     *
     * @returns A single result with the final page's metadata. Reaching `maxPages`
     *     succeeds even if `meta.hasMore` is true. A failed page discards all rows.
     */
    iterate(
        ...[options]: Arguments<P & PaginationOptions>
    ): Promise<EventbriteCollectionResult<T>> {
        return collectPages(this.readPages(options));
    }

    /**
     * Yield rows in order, fetching the next page only when needed.
     * Break out of the loop to stop fetching.
     *
     * @throws {EventbriteError} During iteration if validation or a request fails.
     *     Earlier rows may already have been processed.
     */
    stream(...[options]: Arguments<P & PaginationOptions>): AsyncGenerator<T> {
        return streamPages(this.readPages(options), options?.signal);
    }

    /**
     * Yield complete pages on demand. Save a checkpoint after processing each page.
     * When `meta.hasMore` is true, resume with `meta.continuation` if present,
     * otherwise request the next page number. Keep the same filters.
     *
     * @throws {EventbriteError} During iteration if validation or a request fails.
     */
    pages(
        ...[options]: Arguments<P & PaginationOptions>
    ): AsyncGenerator<EventbritePage<T>> {
        return this.readPages(options);
    }

    /** Resolve the endpoint once, on first consumption, and retain its filters between pages. */
    private readPages(
        options?: P & PaginationOptions,
    ): AsyncGenerator<EventbritePage<T>> {
        let input: P & PaginationOptions;
        try {
            input = snapshotOptions(options);
        } catch (error) {
            // Invalid headers must fail on consumption, just like a rejected request
            return paginate(
                () => Promise.reject(toEventbriteError(error)),
                options,
            );
        }

        const { headers, signal, timeoutMs, expand }: RequestOptions = input;
        const defaults = {
            headers,
            signal,
            timeoutMs,
            expand,
            limit: input.limit,
        };
        let endpoint: ListEndpoint | undefined;

        /** Keep streaming errors typed even if path validation fails before the first request. */
        const load = async (
            position: PageOptions,
        ): Promise<EventbritePage<T>> => {
            try {
                endpoint ??= this.endpoint(input);
                // A returned cursor replaces the page number and vice versa
                return await this.api.list<T>(endpoint, {
                    ...defaults,
                    ...position,
                });
            } catch (error) {
                throw toEventbriteError(error);
            }
        };
        return paginate(load, input);
    }
}

/** Capture the caller's mutable filters and headers once while keeping cancellation live. */
const snapshotOptions = <P extends PageOptions>(options?: P): P => {
    const input = copyLists(options ?? {});
    if (isRecord(input.expand)) input.expand = copyLists(input.expand);
    if (options?.headers !== undefined)
        input.headers = new Headers(options.headers);
    return input as P;
};

/** Both query filters and expansion groups may contain arrays of primitive values. */
const copyLists = (options: object): Record<string, unknown> => {
    const copy: Record<string, unknown> = { ...options };
    for (const [key, value] of Object.entries(copy))
        if (Array.isArray(value)) copy[key] = [...value];
    return copy;
};
