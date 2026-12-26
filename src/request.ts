import { keys } from "./env";
import { createTransport } from "./transport";
import type {
    JSONRequest,
    Query,
    RawOptions,
    SdkConfig,
    Strings,
} from "./types";

const API_ROOT = "https://www.eventbriteapi.com/v3";

/**
 * Bind one bearer token to a trusted API root before issuing requests.
 *
 * @param config - Owner defaults or explicit account credentials and transport
 *     settings.
 *
 * @returns A raw JSON request function scoped to the configured API root.
 *
 * @throws {TypeError} If the root or account credentials are missing or unsafe.
 * @throws {RangeError} If transport settings exceed their supported bounds.
 */
export const createRequest = (config: SdkConfig): JSONRequest => {
    // Reject embedded credentials and URL components that could change route resolution
    const base = new URL(config.baseUrl ?? API_ROOT);
    if (
        base.username ||
        base.password ||
        base.search ||
        base.hash ||
        !isSecure(base)
    )
        throw new TypeError("Expected a secure Eventbrite API root.");

    // Never forward the owner's environment token to a custom host
    if (config.baseUrl && !("token" in config))
        throw new TypeError("A custom API root requires an explicit token.");

    // An explicit but missing token must fail closed for a disconnected account
    const token =
        "token" in config ? config.token : keys().EVENTBRITE_PRIVATE_TOKEN;
    if (!isAccessToken(token))
        throw new TypeError(
            "Provide an Eventbrite access token or set EVENTBRITE_PRIVATE_TOKEN.",
        );

    // Reuse the validated transport and join each route with a single slash
    const send = createTransport(config, config.retries ?? 2);
    const root = base.href.replace(/\/+$/, "");

    return async <T>(path: string, options: RawOptions = {}): Promise<T> => {
        // Keep credentials on the configured origin, including for low-level callers
        const url = buildUrl(root, path, options);
        const headers = new Headers(options.headers);
        headers.set("Authorization", `Bearer ${token}`);
        headers.set("Accept", "application/json");

        // Only the generic request boundary accepts an unverified response type
        const result = await send({
            url: url.href,
            headers,
            method: (options.method ?? "GET").toUpperCase(),
            body: options.body,
            signal: options.signal,
            credentials: [token],
        });
        return result as T;
    };
};

/**
 * Check whether a value can be placed in a bearer header.
 *
 * @param token - A configured credential or an unverified OAuth grant.
 *
 * @returns Whether the value has valid bearer syntax. Eventbrite determines
 *     validity and permissions.
 */
export const isAccessToken = (token: unknown): token is string =>
    typeof token === "string" && /^[a-zA-Z0-9._~+/-]+=*$/.test(token);

/**
 * Allow unencrypted development URLs only on the supported loopback hosts.
 *
 * @param url - The API root or OAuth redirect destination.
 *
 * @returns Whether the URL uses HTTPS or local HTTP.
 */
export const isSecure = (url: URL): boolean =>
    url.protocol === "https:" ||
    (url.protocol === "http:" &&
        ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname));

/**
 * Build a resource path without letting an identifier alter the route.
 *
 * @param parts - The fixed segments of the route template.
 * @param ids - Resource IDs in interpolation order.
 *
 * @returns The relative API path with each ID confined to a single segment.
 *
 * @throws {TypeError} If an ID is empty or contains unsupported characters, or
 *     if the template is missing a static segment.
 */
export const path = (parts: TemplateStringsArray, ...ids: string[]): string => {
    // Tagged templates always include a leading static segment
    const start = parts[0];
    if (start === undefined) throw new TypeError("Expected a path template.");

    return ids.reduce((result: string, id: string, index: number) => {
        // Exclude separators, dot segments and encoded path characters
        if (typeof id !== "string" || !/^[\w~-]+$/.test(id))
            throw new TypeError("Invalid Eventbrite resource identifier.");

        // Append the static segment that follows this identifier
        const next = parts[index + 1];
        if (next === undefined)
            throw new TypeError("Expected a path template.");

        return result + id + next;
    }, start);
};

/**
 * Resolve a v3 route and merge its query with per-call filters and expansions.
 *
 * @param root - The validated versioned root without a trailing slash.
 * @param endpoint - A relative route, optionally with an existing query.
 * @param options - Explicit filters and expansions that take precedence over
 *     inline values.
 *
 * @returns A URL on the configured API origin.
 *
 * @throws {TypeError} If the path is unsafe or a credential parameter is present.
 */
const buildUrl = (root: string, endpoint: string, options: RawOptions): URL => {
    // Reject absolute paths, traversal and fragments before the URL parser normalises them
    const route = endpoint.split("?")[0] ?? "";
    if (!/^\/(?!\/)[\w~/-]+$/.test(route) || endpoint.includes("#"))
        throw new TypeError(
            "Expected a relative Eventbrite API path starting with /.",
        );

    // Preserve false and zero while encoding list filters as comma-separated values
    const url = new URL(root + endpoint);
    const query: Query = options.query ?? {};
    for (const [name, value] of Object.entries(query)) {
        if (value === undefined) continue;
        url.searchParams.set(
            name,
            Array.isArray(value) ? value.join(",") : String(value),
        );
    }

    // Expansions belong to the requested resource type in v2
    const expand = options.expand;
    if (expand !== undefined && isExpansionList(expand)) {
        url.searchParams.set("expand", join(expand));
    } else if (expand) {
        for (const [resource, fields] of Object.entries(expand))
            url.searchParams.set(`expand.${resource}`, join(fields));
    }

    // Check decoded keys from both the inline query and the supplied filters
    for (const key of url.searchParams.keys())
        if (/^(?:access_token|token|client_secret)$/i.test(key))
            throw new TypeError(
                "Pass credentials to the client instead of the query string.",
            );

    return url;
};

const join = (value: Strings): string =>
    typeof value === "string" ? value : value.join(",");

/**
 * Distinguish a v1 expansion list from a v2 map keyed by resource type.
 *
 * @param value - The caller-supplied expansion option.
 *
 * @returns Whether the value is a field name or a list of field names.
 */
const isExpansionList = (
    value: Strings | Record<string, Strings>,
): value is Strings => typeof value === "string" || Array.isArray(value);
