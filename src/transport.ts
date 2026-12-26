import { setTimeout as sleep } from "node:timers/promises";
import { EventbriteError, responseError } from "./errors";
import type { HttpMethod, ResponseType, TransportOptions } from "./types";

const TRANSIENT = new Set([408, 429, 500, 502, 503, 504]);
const READ_METHODS = new Set<HttpMethod>(["GET", "HEAD", "OPTIONS"]);
const MAX_BACKOFF_MS = 10_000;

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
                // HTTP status wins over any error code supplied in the response
                if (
                    index >= budget ||
                    !(error instanceof EventbriteError) ||
                    !(error.status !== undefined
                        ? TRANSIENT.has(error.status)
                        : error.code === "TIMEOUT" ||
                          error.code === "NETWORK_ERROR")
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

/** Reject fractional or overflowing deadlines before Node can clamp the timer. */
const validateTimeout = (duration: number): void => {
    if (
        !Number.isSafeInteger(duration) ||
        duration < 1 ||
        duration > 2_147_483_647
    )
        throw new RangeError("Invalid Eventbrite timeout.");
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
            const data: unknown = await response.json().catch(() => undefined);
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
