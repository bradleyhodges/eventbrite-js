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

/** Pass only the selected scope's provider filters, never IDs or SDK controls. */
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

    /** Restricted refunds can succeed without a JSON acknowledgement. */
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
        const result = await this.#request("GET", path, {
            ...controlsFor(options, kind),
            params: { ...params, ...pageQuery(options, size) },
        });
        return parsePage<T>(result, key, options, size);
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

    /** Collect in order. A failed page discards the partial array. */
    iterate(
        ...[options]: Arguments<P & PaginationOptions>
    ): Promise<EventbriteCollectionResult<T>> {
        return collectPages(this.readPages(options));
    }

    /** Fetch on demand. A failed request throws after any previously delivered rows. */
    stream(...[options]: Arguments<P & PaginationOptions>): AsyncGenerator<T> {
        return streamPages(this.readPages(options), options?.signal);
    }

    /** Yield complete pages for checkpointing. Break to stop before the next request. */
    pages(
        ...[options]: Arguments<P & PaginationOptions>
    ): AsyncGenerator<EventbritePage<T>> {
        return this.readPages(options);
    }

    /** Resolve the endpoint once, on first consumption, and retain its filters between pages. */
    private readPages(
        options?: P & PaginationOptions,
    ): AsyncGenerator<EventbritePage<T>> {
        const input = { ...options } as P & PaginationOptions;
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
