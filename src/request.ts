import { isRecord, toEventbriteError } from "./errors";
import { createTransport } from "./transport";
import type {
    HttpMethod,
    JSONRequest,
    Query,
    RawOptions,
    ResponseType,
    SdkConfig,
    Strings,
} from "./types";

const API_ROOT = "https://www.eventbriteapi.com/v3";
const METHODS = new Set<HttpMethod>([
    "GET",
    "HEAD",
    "OPTIONS",
    "POST",
    "PUT",
    "PATCH",
    "DELETE",
]);
const RESPONSE_TYPES = new Set<ResponseType>([
    "json",
    "text",
    "blob",
    "arrayBuffer",
    "raw",
]);
const CREDENTIAL =
    /^(?:access_token|token|client_secret|api_key|password|upload_token|refresh_token|authorization)$/i;

/**
 * Bind one bearer token to a trusted API root before issuing requests.
 *
 * @param config - Owner defaults or explicit account credentials and transport
 *     settings.
 *
 * @returns A raw request function scoped to the configured API root.
 *
 * @throws {TypeError} If the root or account credentials are missing or unsafe.
 * @throws {RangeError} If transport settings exceed their supported bounds.
 */
export const createRequest = (config: SdkConfig): JSONRequest => {
    // Reject embedded credentials and URL components that could change route resolution
    const rootUrl = config.baseUrl ?? API_ROOT;
    if (
        !URL.canParse(rootUrl) ||
        rootUrl.includes("?") ||
        rootUrl.includes("#")
    )
        throw new TypeError("Expected a secure Eventbrite API root.");
    const base = new URL(rootUrl);
    if (base.username || base.password || !isSecure(base))
        throw new TypeError("Expected a secure Eventbrite API root.");

    const token = accountToken(config);
    if (!isAccessToken(token))
        throw new TypeError(
            "Provide an Eventbrite private or access token, or set EVENTBRITE_PRIVATE_TOKEN.",
        );

    // Reuse the validated transport and join each route with a single slash
    const send = createTransport(config, config.retries ?? 2);
    const root = base.href.replace(/\/+$/, "");

    return async <T>(
        method: HttpMethod,
        path: string,
        options: RawOptions = {},
    ): Promise<T> => {
        try {
            // Validate the request before sending credentials or starting a retry loop
            const { responseType = "json", signal, timeoutMs } = options;
            if (!METHODS.has(method) || !RESPONSE_TYPES.has(responseType))
                throw new TypeError(
                    "Unsupported HTTP method or response format.",
                );
            if (
                (method === "GET" || method === "HEAD") &&
                options.body !== undefined
            )
                throw new TypeError("Read requests cannot include a body.");

            // Bind authentication after checking the final URL and user headers
            const url = buildUrl(root, path, options);
            const headers = new Headers(options.headers);
            for (const name of [
                "authorization",
                "proxy-authorization",
                "host",
                "cookie",
            ])
                if (headers.has(name))
                    throw new TypeError("Reserved request header.");
            headers.set("Authorization", `Bearer ${token}`);
            if (!headers.has("Accept"))
                headers.set("Accept", "application/json");

            // Only the generic request boundary accepts an unchecked response type
            const credentials = [token];
            const body = encodeBody(options.body, headers, credentials);
            const result = await send({
                url: url.href,
                method,
                headers,
                body,
                credentials,
                signal,
                timeoutMs,
                responseType,
                // Obtaining a signed grant is a workflow step even though it uses GET
                singleAttempt:
                    url.pathname.endsWith("/media/upload/") ||
                    url.pathname.endsWith("/media/upload"),
            });
            return result as T;
        } catch (error) {
            throw toEventbriteError(error);
        }
    };
};

/**
 * Resolve credentials once at construction. Presence matters even when a
 * caller passes undefined, so a disconnected user cannot become the owner.
 *
 * @throws {TypeError} For conflicting credentials or an implicit token on a custom host.
 */
const accountToken = (config: SdkConfig): string | undefined => {
    if ("auth" in config) {
        const { auth } = config;
        if ("token" in config)
            throw new TypeError("Supply either auth or token.");
        if (!isRecord(auth))
            throw new TypeError("Expected an Eventbrite auth object.");
        const hasPrivateToken = Object.hasOwn(auth, "privateToken");
        const hasAccessToken = Object.hasOwn(auth, "accessToken");
        if (hasPrivateToken === hasAccessToken)
            throw new TypeError(
                "Supply exactly one of auth.privateToken or auth.accessToken.",
            );
        return hasPrivateToken ? auth.privateToken : auth.accessToken;
    }
    if ("token" in config) return config.token;

    // Never forward the owner's environment token to a custom host
    if (config.baseUrl)
        throw new TypeError("A custom API root requires an explicit token.");
    return process.env.EVENTBRITE_PRIVATE_TOKEN?.trim();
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
    const query: Query = options.params ?? {};
    for (const [name, value] of Object.entries(query)) {
        if (value === undefined || value === null) continue;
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
        if (CREDENTIAL.test(key))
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

/**
 * Prepare a reusable body while collecting secrets that the API might echo.
 *
 * @param value - Native Eventbrite input or an already encoded request body.
 * @param headers - A private copy of the caller's headers.
 * @param credentials - Request-scoped secrets to redact from diagnostics.
 *
 * @returns A Fetch body, or undefined for a bodyless operation.
 *
 * @throws {TypeError} If the input cannot be represented as a request body.
 */
const encodeBody = (
    value: unknown,
    headers: Headers,
    credentials: string[],
): BodyInit | undefined => {
    // Let Fetch set multipart boundaries and the form content type
    if (value instanceof FormData || value instanceof URLSearchParams) {
        for (const [key, entry] of value)
            if (CREDENTIAL.test(key) && typeof entry === "string")
                credentials.push(entry);
        return value;
    }
    if (
        value === undefined ||
        typeof value === "string" ||
        value instanceof Blob ||
        value instanceof ArrayBuffer
    )
        return value;
    if (ArrayBuffer.isView(value))
        return new Uint8Array(
            value.buffer,
            value.byteOffset,
            value.byteLength,
        ).slice();
    if (value instanceof ReadableStream)
        throw new TypeError("Use a buffered request body.");

    // Keep native field names, false, zero and null intact in nested payloads
    if (!headers.has("Content-Type"))
        headers.set("Content-Type", "application/json");
    const json = JSON.stringify(value, (key: string, field: unknown) => {
        if (CREDENTIAL.test(key) && typeof field === "string")
            credentials.push(field);
        return field;
    });
    if (json === undefined)
        throw new TypeError("Expected a serialisable body.");
    return json;
};
