import { setTimeout as sleep } from "node:timers/promises";
import { EventbriteError, responseError } from "./errors";
import type { HttpMethod, ResponseType, TransportOptions } from "./types";
import { EVENTBRITE_SDK_VERSION } from "./version";

const TRANSIENT = new Set([408, 429, 500, 502, 503, 504]);
const READ_METHODS = new Set<HttpMethod>(["GET", "HEAD", "OPTIONS"]);
const MAX_BACKOFF_MS = 10_000;
const MAX_ERROR_BODY_BYTES = 64 * 1024;

interface Attempt {
    url: string;
    method: HttpMethod;
    headers: Headers;
    body?: BodyInit;
    signal?: AbortSignal | null;
    credentials: readonly string[];
    timeoutMs?: number;
    responseType?: ResponseType;
    singleAttempt?: boolean;
}

type Send = (request: Attempt) => Promise<unknown>;

interface RetryTiming {
    now: () => number;
    random: () => number;
    pause: (delay: number, signal?: AbortSignal | null) => Promise<void>;
}

const SYSTEM_TIMING: RetryTiming = {
    now: Date.now,
    random: Math.random,
    pause: (delay, signal) =>
        sleep(delay, undefined, { signal: signal ?? undefined }),
};

/**
 * Create a sender with one retry budget per operation, including concurrent reads.
 *
 * @param config - A trusted Fetch implementation and per-attempt deadline.
 * @param retries - Number of extra attempts allowed for safely repeatable requests.
 * @param timing - Clock, jitter and cancellable delay used by the retry loop.
 *
 * @returns A sender that applies the deadline through body parsing. Raw responses
 *     transfer ownership to the caller as soon as headers arrive.
 *
 * @throws {RangeError} If the timeout or retry count exceeds its supported range.
 * @throws {TypeError} If no Fetch implementation is available.
 */
export const createTransport = (
    config: TransportOptions,
    retries = 0,
    timing: RetryTiming = SYSTEM_TIMING,
): Send => {
    // Snapshot this client's defaults so changing one client cannot affect another
    const fetch = config.fetch ?? globalThis.fetch;
    const timeoutMs = config.timeoutMs ?? 15_000;
    if (typeof fetch !== "function")
        throw new TypeError("Expected a Fetch implementation.");
    validateTimeout(timeoutMs);
    if (!Number.isInteger(retries) || retries < 0 || retries > 5)
        throw new RangeError("Eventbrite retries must be between 0 and 5.");

    return async (request: Attempt): Promise<unknown> => {
        // Never infer write safety from headers or replay a one-shot body
        const duration = request.timeoutMs ?? timeoutMs;
        if (request.timeoutMs !== undefined) validateTimeout(duration);

        const repeatable =
            !request.singleAttempt &&
            READ_METHODS.has(request.method) &&
            !(request.body instanceof ReadableStream);
        const budget = repeatable ? retries : 0;

        // The request owns a fresh Headers instance. Preserve its bearer token across retries.
        request.headers.set(
            "User-Agent",
            buildUserAgent(config.userAgentSuffix),
        );

        for (let index = 0; ; index++) {
            if (request.signal?.aborted)
                throw new EventbriteError("ABORTED", { attempts: index });

            try {
                return await attempt(
                    fetch,
                    request,
                    duration,
                    index + 1,
                    timing,
                );
            } catch (error) {
                if (
                    index >= budget ||
                    !(error instanceof EventbriteError) ||
                    !isTransient(error)
                )
                    throw error;

                // Do not shorten an excessive server delay and retry too early
                const delay =
                    error.retryAfterMs ??
                    Math.round((0.5 + timing.random()) * 250 * 2 ** index);
                if (delay > MAX_BACKOFF_MS) throw error;
                try {
                    await timing.pause(delay, request.signal);
                } catch (reason) {
                    if (!request.signal?.aborted) throw reason;
                    throw new EventbriteError("ABORTED", {
                        attempts: index + 1,
                    });
                }
            }
        }
    };
};

/** An HTTP status takes precedence over a provider code that resembles a network failure. */
const isTransient = (error: EventbriteError): boolean => {
    if (error.status !== undefined) return TRANSIENT.has(error.status);
    return error.code === "TIMEOUT" || error.code === "NETWORK_ERROR";
};

/** Reject fractional or overflowing deadlines before Node can clamp the timer. */
const validateTimeout = (duration: number): void => {
    if (
        !Number.isSafeInteger(duration) ||
        duration < 1 ||
        duration > 2_147_483_647
    )
        throw new RangeError("Invalid Eventbrite timeout.");
};

/** Get the runtime token for the user agent */
const getRuntimeToken = (): string => {
    if (typeof globalThis !== "undefined") {
        if ("Bun" in globalThis)
            return `bun/${(globalThis as unknown as { Bun: { version: string } }).Bun.version}`;

        if ("Deno" in globalThis)
            return `deno/${(globalThis as unknown as { Deno: { version: { deno: string } } }).Deno.version.deno}`;
    }

    if (typeof process !== "undefined" && process.versions?.node)
        return `node/${process.versions.node}`;

    if (typeof navigator !== "undefined" && navigator.userAgent)
        return "browser";

    return "unknown";
};

/** Build the RFC 9110 comment block with docs URL and optional OS/arch metadata */
const getCommentBlock = (): string => {
    const parts = [`+https://docs.eventbrite.oss.bhodges.me`];

    if (typeof process !== "undefined" && process.platform && process.arch) {
        parts.push(process.platform, process.arch);
    }

    return `(${parts.join("; ")})`;
};

/** The base user agent for the Eventbrite SDK */
const EVENTBRITE_USER_AGENT = [
    `eventbrite-js/${EVENTBRITE_SDK_VERSION}`,
    getCommentBlock(),
    getRuntimeToken(),
].join(" ");

/** Build the final user agent string, optionally appending a consumer suffix */
const buildUserAgent = (userAgentSuffix?: string): string => {
    const suffix = userAgentSuffix?.trim();
    return suffix
        ? `${EVENTBRITE_USER_AGENT} ${suffix}`
        : EVENTBRITE_USER_AGENT;
};

/**
 * Send one prepared request and dispose of the deadline on every exit path.
 *
 * @param fetch - Client-scoped Fetch implementation.
 * @param request - Validated request and secrets to remove from reflected errors.
 * @param duration - Maximum milliseconds for this attempt.
 * @param attempts - Attempt number, starting at one.
 * @param timing - Clock for interpreting server retry dates.
 *
 * @returns The unmodified response in raw mode or the requested parsed value.
 *
 * @throws {EventbriteError} If the request or body read fails.
 */
const attempt = async (
    fetch: typeof globalThis.fetch,
    request: Attempt,
    duration: number,
    attempts: number,
    timing: RetryTiming,
): Promise<unknown> => {
    // Use a new deadline for every attempt, including retries after timeouts
    const deadline = new AbortController();
    const signal = request.signal
        ? AbortSignal.any([request.signal, deadline.signal])
        : deadline.signal;
    const timer = setTimeout(() => deadline.abort(), duration);
    try {
        // Decline redirects so credentials never follow an untrusted Location
        const response = await fetch(request.url, {
            method: request.method,
            body: request.body,
            headers: request.headers,
            cache: "no-store",
            credentials: "omit",
            redirect: "manual",
            signal,
        });

        // A custom Fetch implementation can resolve even after the caller cancels
        signal.throwIfAborted();

        // Handle errors before allowing raw access to headers and body
        if (!response.ok) {
            const data = await readErrorBody(response, signal);
            throw responseError(
                response,
                data,
                request.credentials,
                attempts,
                timing.now(),
            );
        }

        // Await the body before releasing its deadline, except for caller-owned responses
        const result = await parseResponse(
            response,
            request.responseType,
            attempts,
        );
        signal.throwIfAborted();
        return result;
    } catch (error) {
        // Do not expose native Fetch errors, which can include request details
        if (request.signal?.aborted)
            throw new EventbriteError("ABORTED", { attempts });
        if (error instanceof EventbriteError) throw error;
        throw new EventbriteError(
            deadline.signal.aborted ? "TIMEOUT" : "NETWORK_ERROR",
            { attempts },
        );
    } finally {
        clearTimeout(timer);
    }
};

/**
 * Read bounded JSON diagnostics without losing the HTTP status or retry headers.
 *
 * @returns The complete JSON value, or undefined for unavailable or unsuitable bodies.
 */
const readErrorBody = async (
    { body, headers }: Response,
    signal: AbortSignal,
): Promise<unknown> => {
    if (!body || body.locked) return undefined;
    const reader = body.getReader();

    /** A slow or failed stream cancellation must not delay the HTTP error. */
    const cancel = (): void => {
        void reader.cancel().catch(() => undefined);
    };

    // Custom Fetch implementations may not propagate the request signal to the body
    signal.addEventListener("abort", cancel, { once: true });
    try {
        // Skip proxy pages and large responses before pulling any chunks
        if (
            /^text\/html(?:\s*;|$)/i.test(headers.get("content-type") ?? "") ||
            Number(headers.get("content-length")) > MAX_ERROR_BODY_BYTES
        ) {
            cancel();
            return undefined;
        }

        // Count actual bytes as compressed and chunked bodies may exceed the declared length
        const decoder = new TextDecoder();
        let size = 0;
        let text = "";
        while (true) {
            const { done, value } = await reader.read();
            if (signal.aborted) return undefined;
            if (done) break;
            size += value.byteLength;
            if (size > MAX_ERROR_BODY_BYTES) {
                cancel();
                return undefined;
            }
            text += decoder.decode(value, { stream: true });
        }
        return JSON.parse(text + decoder.decode());
    } catch {
        // Unreadable or malformed diagnostics still leave the response headers usable
        return undefined;
    } finally {
        signal.removeEventListener("abort", cancel);
        reader.releaseLock();
    }
};

/**
 * Read a successful response exactly once, allowing empty refund and 204 bodies.
 *
 * @param response - Successful HTTP response.
 * @param format - Desired format, defaulting to JSON.
 * @param attempts - Attempt count to attach to parsing failures.
 *
 * @returns The requested value, or undefined for an empty JSON body.
 *
 * @throws {EventbriteError} If a non-empty JSON response is malformed.
 */
const parseResponse = async (
    response: Response,
    format: ResponseType = "json",
    attempts: number,
): Promise<unknown> => {
    if (format === "raw") return response;
    if (format === "blob") return response.blob();
    if (format === "arrayBuffer") return response.arrayBuffer();

    const text = await response.text();
    if (format === "text") return text;
    if (!text) return undefined;

    // Treat invalid JSON as a protocol error, distinct from a failed network read
    try {
        return JSON.parse(text);
    } catch {
        throw new EventbriteError("INVALID_RESPONSE", {
            status: response.status,
            attempts,
        });
    }
};
