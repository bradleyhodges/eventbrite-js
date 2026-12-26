import { keys } from "./env";
import { EventbriteError, isRecord } from "./errors";
import { isAccessToken, isSecure } from "./request";
import { createTransport } from "./transport";
import type { TransportOptions } from "./types";

const AUTHORIZE_URL = "https://www.eventbrite.com/oauth/authorize";
const TOKEN_URL = "https://www.eventbrite.com/oauth/token";
const RESERVED = [
    "state",
    "code",
    "access_token",
    "error",
    "error_description",
    "token_type",
    "expires_in",
];

export interface OAuthConfig extends TransportOptions {
    /** The app API key. When supplied, no environment defaults are read. */
    clientId?: string;
    /** Server only. Required solely to redeem an authorization code. */
    clientSecret?: string;
}

/**
 * One authorisation attempt. Store this record in the initiating user's session
 * and consume it once when handling the callback.
 */
export interface Authorization {
    url: string;
    state: string;
    redirectUri: string;
    responseType: "code" | "token";
}

/**
 * A sensitive grant. Pass `access_token` to `createClient` and interpret
 * `expires_in` as seconds when supplied.
 */
export interface OAuthToken {
    access_token: string;
    token_type?: string;
    expires_in?: number;
}

export interface OAuthClient {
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
    authorize: (
        redirectUri: string,
        responseType?: Authorization["responseType"],
    ) => Authorization;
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
    complete: (
        callback: string | URL,
        expected: Authorization,
        signal?: AbortSignal,
    ) => Promise<OAuthToken>;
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
    exchangeCode: (
        code: string,
        redirectUri: string,
        signal?: AbortSignal,
    ) => Promise<OAuthToken>;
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
export const createOAuth = (config: OAuthConfig = {}): OAuthClient => {
    // Keep explicit app credentials independent of the server's default app
    const env = "clientId" in config ? undefined : keys();
    const clientId = config.clientId ?? env?.EVENTBRITE_API_KEY;
    const secret = config.clientSecret ?? env?.EVENTBRITE_CLIENT_SECRET;
    if (!clientId?.trim())
        throw new TypeError("An Eventbrite client ID is required.");

    // Leave retries disabled because a code can only be redeemed once
    const send = createTransport(config);

    /**
     * Bind a fresh state value to the selected response type and callback.
     *
     * @param redirectUri - The registered callback URL, including any fixed query
     *     parameters.
     * @param responseType - Use `code` for server exchange or `token` for an
     *     implicit grant.
     *
     * @returns The complete attempt for the caller to persist.
     *
     * @throws {TypeError} If the redirect is insecure or includes credentials, a
     *     fragment or reserved parameters.
     */
    const authorize = (
        redirectUri: string,
        responseType: Authorization["responseType"] = "code",
    ): Authorization => {
        // Check the destination before including it in the consent URL
        validateRedirect(redirectUri);

        // Generate state independently for every attempt, including concurrent sign-ins
        const state = crypto.randomUUID();
        const url = new URL(AUTHORIZE_URL);
        url.search = new URLSearchParams({
            response_type: responseType,
            client_id: clientId,
            redirect_uri: redirectUri,
            state,
        }).toString();

        return { url: url.href, state, redirectUri, responseType };
    };

    /**
     * Send a one-time code and the app secret to the token endpoint.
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
     */
    const exchangeCode = async (
        code: string,
        redirectUri: string,
        signal?: AbortSignal,
    ): Promise<OAuthToken> => {
        // Reject incomplete exchanges locally before sending sensitive fields
        validateRedirect(redirectUri);
        if (!secret?.trim())
            throw new TypeError(
                "Code exchange requires EVENTBRITE_CLIENT_SECRET.",
            );
        if (!code.trim())
            throw new TypeError("An authorization code is required.");

        // The token endpoint uses form encoding and has no API bearer header
        const data = await send({
            url: TOKEN_URL,
            method: "POST",
            headers: new Headers({
                "Content-Type": "application/x-www-form-urlencoded",
                Accept: "application/json",
            }),
            body: new URLSearchParams({
                grant_type: "authorization_code",
                client_id: clientId,
                client_secret: secret,
                redirect_uri: redirectUri,
                code,
            }).toString(),
            credentials: [secret, code],
            signal,
        });

        // Check the response envelope before reading token fields
        if (!isRecord(data))
            throw new EventbriteError("INVALID_OAUTH_RESPONSE");
        return readToken(data);
    };

    /**
     * Resolve a validated callback using the flow selected at authorisation.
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
     */
    const complete = async (
        callback: string | URL,
        expected: Authorization,
        signal?: AbortSignal,
    ): Promise<OAuthToken> => {
        // Validate the session binding even when the user declined consent
        const params = callbackParams(callback, expected);
        if (params.has("error"))
            throw new EventbriteError(
                params.get("error") === "access_denied"
                    ? "ACCESS_DENIED"
                    : "OAUTH_ERROR",
            );

        // Only the implicit flow can deliver an access token directly
        if (expected.responseType === "token" && !params.has("code"))
            return readToken(Object.fromEntries(params));

        // Reject mixed grants before exchanging a code with the stored redirect URI
        const code = params.get("code");
        if (
            expected.responseType !== "code" ||
            !code ||
            params.has("access_token")
        )
            throw new EventbriteError("INVALID_OAUTH_RESPONSE");
        return exchangeCode(code, expected.redirectUri, signal);
    };

    return { authorize, complete, exchangeCode };
};

/**
 * Parse a URL without echoing a potentially sensitive grant in a parser error.
 *
 * @param value - An absolute redirect or callback URL.
 *
 * @returns A fresh URL instance.
 *
 * @throws {TypeError} If the URL cannot be parsed.
 */
const parseUrl = (value: string | URL): URL => {
    if (!URL.canParse(value)) throw new TypeError("Invalid OAuth URL.");
    return new URL(value);
};

/**
 * Reserve the response fields and fragment for Eventbrite.
 *
 * @param value - The registered callback URL, including any fixed query
 *     parameters.
 *
 * @returns The parsed destination, allowing HTTP only for local development.
 *
 * @throws {TypeError} If the redirect is insecure or includes credentials, a
 *     fragment or reserved parameters.
 */
const validateRedirect = (value: string): URL => {
    // Exclude user information and parameters that could be mistaken for a grant
    const url = parseUrl(value);
    if (
        !isSecure(url) ||
        url.username ||
        url.password ||
        url.hash ||
        RESERVED.some((key: string) => url.searchParams.has(key))
    )
        throw new TypeError("Invalid Eventbrite redirect URI.");
    return url;
};

/**
 * Match the callback to its original destination and one-time state.
 *
 * @param callback - The full callback URL, including the fragment for implicit
 *     grants.
 * @param expected - The one-time attempt retrieved from the initiating user's
 *     session.
 *
 * @returns The unambiguous response parameters for the expected OAuth flow.
 *
 * @throws {TypeError} If a URL is malformed or the stored redirect is unsafe.
 * @throws {EventbriteError} If the destination, state or response fields
 *     conflict.
 */
const callbackParams = (
    callback: string | URL,
    expected: Authorization,
): URLSearchParams => {
    // Compare parsed origins and paths to avoid accepting a partial URL match
    const url = parseUrl(callback);
    const target = validateRedirect(expected.redirectUri);
    if (
        url.origin !== target.origin ||
        url.pathname !== target.pathname ||
        url.username ||
        url.password
    )
        throw new EventbriteError("INVALID_REDIRECT");

    // Require each registered query parameter exactly once with its original value
    for (const [name, value] of target.searchParams)
        if (
            url.searchParams.getAll(name).length !== 1 ||
            url.searchParams.get(name) !== value
        )
            throw new EventbriteError("INVALID_REDIRECT");

    // Eventbrite documents both query and fragment delivery for the client-side grant
    const params = new URLSearchParams(url.search);
    if (expected.responseType === "token") {
        for (const [name, value] of new URLSearchParams(url.hash.slice(1)))
            params.append(name, value);
    } else if (url.hash) throw new EventbriteError("INVALID_OAUTH_RESPONSE");

    // Check state across both delivery locations before trusting any grant
    if (
        !expected.state ||
        params.get("state") !== expected.state ||
        params.getAll("state").length !== 1
    )
        throw new EventbriteError("INVALID_STATE");

    // Prevent duplicate fields from selecting different grants in different parsers
    for (const name of RESERVED)
        if (params.getAll(name).length > 1)
            throw new EventbriteError("INVALID_OAUTH_RESPONSE");
    return params;
};

/**
 * Normalise token endpoint JSON and implicit callback strings.
 *
 * @param data - Unverified fields from the selected OAuth flow.
 *
 * @returns The account's access token and any provider-supplied type and
 *     lifetime.
 *
 * @throws {EventbriteError} If the bearer syntax or token lifetime is invalid.
 */
const readToken = (data: Record<string, unknown>): OAuthToken => {
    // Reject malformed credentials before they reach storage or a request header
    if (!isAccessToken(data.access_token))
        throw new EventbriteError("INVALID_OAUTH_RESPONSE");

    // Retain only the fields consumed by callers
    const result: OAuthToken = { access_token: data.access_token };
    if (typeof data.token_type === "string")
        result.token_type = data.token_type;

    // Accept decimal strings from URL parameters and numbers from token JSON
    if (data.expires_in !== undefined) {
        if (
            typeof data.expires_in !== "number" &&
            !(
                typeof data.expires_in === "string" &&
                /^\d+$/.test(data.expires_in)
            )
        )
            throw new EventbriteError("INVALID_OAUTH_RESPONSE");

        // Exclude negative, fractional and imprecise lifetimes
        const seconds = Number(data.expires_in);
        if (!Number.isSafeInteger(seconds) || seconds < 0)
            throw new EventbriteError("INVALID_OAUTH_RESPONSE");
        result.expires_in = seconds;
    }
    return result;
};
