import { EventbriteError, isRecord } from "./errors";
import type {
    Deleted,
    JSONRequest,
    Page,
    Pagination,
    RawOptions,
    RequestOptions,
} from "./types";

/** Shared wire conventions for resource methods. The raw request keeps original field names. */
export class BaseApi {
    readonly #request: JSONRequest;

    constructor(request: JSONRequest) {
        this.#request = request;
    }

    /**
     * Read a resource and convert nested response fields in one pass.
     *
     * @param route - The relative path for this operation.
     * @param options - Request controls and any endpoint-specific query
     *     parameters.
     *
     * @returns The camel-case representation of the response object.
     *
     * @throws {EventbriteError} If the response is missing or is not a JSON
     *     object.
     */
    async get<T>(route: string, options?: RequestOptions): Promise<T> {
        // Enforce a bodyless GET even when an untyped caller passes raw options
        const result = await this.#request(route, {
            ...options,
            method: "GET",
            body: undefined,
        });
        return resource<T>(result);
    }

    /**
     * Check a collection before exposing its rows to a consumer.
     *
     * @param route - The relative path for this operation.
     * @param key - The camel-case name of the expected collection.
     * @param options - Request controls and any endpoint-specific query
     *     parameters.
     *
     * @returns One page with pagination metadata normalised when present.
     *
     * @throws {EventbriteError} If the collection, its rows or its pagination
     *     envelope have an invalid shape.
     */
    async list<Key extends string, Item>(
        route: string,
        key: Key,
        options?: RequestOptions,
    ): Promise<Page<Key, Item>> {
        // Use the same field conversion for collection keys, rows and metadata
        const result = await this.get<Page<Key, Item> & Pagination>(
            route,
            options,
        );

        // Reject missing collections instead of treating malformed responses as empty pages
        if (!Array.isArray(result[key]) || !result[key].every(isRecord))
            throw new EventbriteError("INVALID_RESPONSE");

        // Pricing exposes page counts alongside the rows, so copy them into the shared shape
        if (result.pagination === undefined && "pageNumber" in result) {
            const {
                pageNumber,
                pageCount,
                pageSize,
                objectCount,
                hasMoreItems,
                continuation,
            } = result;
            result.pagination = {
                pageNumber,
                pageCount,
                pageSize,
                objectCount,
                hasMoreItems,
                continuation,
            };
        }

        // Allow unpaginated catalogues while rejecting malformed pagination objects
        if (result.pagination !== undefined && !isRecord(result.pagination))
            throw new EventbriteError("INVALID_RESPONSE");
        return result;
    }

    /**
     * Submit a mutation that returns a JSON resource.
     *
     * @param route - The relative path for this operation.
     * @param input - The endpoint payload, or `undefined` for a bodyless action.
     * @param options - Request controls and any endpoint-specific query
     *     parameters.
     *
     * @returns The updated resource or action result with camel-case keys.
     *
     * @throws {EventbriteError} If the response is missing or is not a JSON
     *     object.
     */
    async post<T>(
        route: string,
        input: object | undefined,
        options?: RequestOptions,
    ): Promise<T> {
        const result = await this.#request(route, jsonBody(input, options));
        return resource<T>(result);
    }

    /**
     * Submit a mutation that can succeed with an empty response.
     *
     * @param route - The relative path for this operation.
     * @param input - The payload in Eventbrite's wire format.
     * @param options - Request controls and any endpoint-specific query
     *     parameters.
     *
     * @returns A promise that resolves on success without requiring a resource
     *     body.
     */
    async submit(
        route: string,
        input: object,
        options?: RequestOptions,
    ): Promise<void> {
        await this.#request(route, jsonBody(input, options));
    }

    /**
     * Delete a resource and retain the endpoint's acknowledgement.
     *
     * @param route - The relative path for this operation.
     * @param options - Request controls and any endpoint-specific query
     *     parameters.
     *
     * @returns The deletion flag or, for discounts, the removed record.
     *
     * @throws {EventbriteError} If the response is missing or is not a JSON
     *     object.
     */
    async remove<T = Deleted>(
        route: string,
        options?: RequestOptions,
    ): Promise<T> {
        const result = await this.#request(route, {
            ...options,
            method: "DELETE",
            body: undefined,
        });
        return resource<T>(result);
    }
}

/** Share the bound transport across groups without allocating every method per connection. */
export abstract class ResourceApi {
    protected readonly api: BaseApi;

    constructor(api: BaseApi) {
        this.api = api;
    }
}

/**
 * Prepare a JSON write while preserving explicit null and false values.
 *
 * @param input - The API payload, or `undefined` to omit the body.
 * @param options - Per-call headers, query parameters and cancellation signal.
 *
 * @returns POST options with a serialised body and a consistent content type.
 */
const jsonBody = (
    input: object | undefined,
    options?: RequestOptions,
): RawOptions => {
    // Override conflicting content types on a copy of the caller's headers
    const headers = new Headers(options?.headers);
    headers.set("Content-Type", "application/json");
    return { ...options, headers, method: "POST", body: JSON.stringify(input) };
};

/**
 * Check the outer response shape before mapping resource fields.
 *
 * @param input - The parsed response from the raw transport.
 *
 * @returns A converted object. Endpoint-specific fields rely on the API contract.
 *
 * @throws {EventbriteError} If the response is missing or is not a JSON object.
 */
const resource = <T>(input: unknown): T => {
    // Reject empty and scalar successes before assigning the resource type
    if (!isRecord(input)) throw new EventbriteError("INVALID_RESPONSE");

    // Limit the field-name cache to this response
    return camelCase(input, new Map()) as T;
};

/**
 * Convert nested API keys while preserving signed upload fields verbatim.
 *
 * @param input - A JSON value from this response.
 * @param fields - A conversion cache shared by records within this response.
 *
 * @returns A copy with camel-case field names, preserving leading underscores.
 */
const camelCase = (input: unknown, fields: Map<string, string>): unknown => {
    // Visit expanded collections in order and leave scalar values intact
    if (Array.isArray(input))
        return input.map((item: unknown) => camelCase(item, fields));
    if (!isRecord(input)) return input;

    // Reuse converted names across repeated records on the same page
    const output: Record<string, unknown> = {};
    for (const name of Object.keys(input)) {
        let key = fields.get(name);
        if (key === undefined) {
            key = name.replace(
                /(?<=[a-z0-9])_([a-z0-9])/g,
                (_: string, letter: string) => letter.toUpperCase(),
            );
            fields.set(name, key);
        }

        // Skip the prototype setter when copying keys from untrusted JSON
        if (key === "__proto__") continue;

        // Changing signed form keys would invalidate the media upload
        output[key] =
            name === "upload_data"
                ? input[name]
                : camelCase(input[name], fields);
    }
    return output;
};
