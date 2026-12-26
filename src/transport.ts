import { createFetch } from "ofetch";
import { EventbriteError, responseError } from "./errors";
import type { TransportOptions } from "./types";

const TRANSIENT = new Set([408, 429, 500, 502, 503, 504]);
const MAX_BACKOFF_MS = 10_000;

interface Attempt {
    url: string;
    method: string;
    headers: Headers;
    body?: BodyInit | null;
    signal?: AbortSignal | null;
    credentials: readonly string[];
}

type Send = (request: Attempt) => Promise<unknown>;

/**
 * Create a transport that retries transient GET failures within a fixed budget.
 *
 * @param fetch - A trusted Fetch implementation, defaulting to the runtime's
 *     Fetch.
 * @param timeoutMs - The per-attempt deadline in milliseconds, including body
 *     reads.
 * @param retries - The number of additional GET attempts, from zero to five.
 *
 * @returns A sender that propagates cancellation during an attempt or a retry
 *     delay.
 *
 * @throws {RangeError} If the timeout is outside the timer range or the retry
 *     count is invalid.
 */
export const createTransport = (
    { fetch, timeoutMs = 15_000 }: TransportOptions,
    retries = 0,
): Send => {
    // Keep deadlines within the timer range and cap the number of extra requests
    if (
        !Number.isSafeInteger(timeoutMs) ||
        timeoutMs < 1 ||
        timeoutMs > 2_147_483_647
    )
        throw new RangeError("Invalid Eventbrite timeout.");
    if (!Number.isInteger(retries) || retries < 0 || retries > 5)
        throw new RangeError("Eventbrite retries must be between 0 and 5.");

    // Isolate any custom Fetch implementation to this client
    const http = createFetch({ fetch });

    /**
     * Send a single request and read its response within the same deadline.
     *
     * @param request - The prepared request and credentials to redact from
     *     errors.
     *
     * @returns Parsed JSON or `undefined` when the body is empty.
     *
     * @throws {EventbriteError} On timeout, network failure, rejected status or
     *     invalid success JSON. Caller cancellation preserves its own reason.
     */
    const attempt = async (request: Attempt): Promise<unknown> => {
        // Combine caller cancellation with a fresh deadline for this attempt
        const timeout = AbortSignal.timeout(timeoutMs);
        const signal = request.signal
            ? AbortSignal.any([request.signal, timeout])
            : timeout;
        signal.throwIfAborted();

        // Keep redirects manual and retain control of parsing and retry decisions
        const response = await http
            .raw<unknown, "text">(request.url, {
                method: request.method,
                body: request.body,
                headers: request.headers,
                cache: "no-store",
                credentials: "omit",
                redirect: "manual",
                responseType: "text",
                ignoreResponseError: true,
                retry: false,
                signal,
            })
            .catch(() => {
                // Preserve cancellation without exposing the underlying request context
                request.signal?.throwIfAborted();
                throw new EventbriteError(
                    timeout.aborted ? "TIMEOUT" : "NETWORK_ERROR",
                );
            });

        // Empty responses include 204 and the successful full-order refund
        const text = response._data;
        let data: unknown;
        if (text) {
            try {
                data = JSON.parse(text);
            } catch {
                // Keep non-JSON error statuses available for retry decisions
                if (response.ok)
                    throw new EventbriteError("INVALID_RESPONSE", {
                        status: response.status,
                    });
            }
        }

        // Expose only selected provider details after redaction
        if (!response.ok)
            throw responseError(response, data, request.credentials);
        return data;
    };

    return async (request: Attempt): Promise<unknown> => {
        // Keep the retry budget local to each call, including concurrent reads
        for (let index = 0; ; index++) {
            try {
                return await attempt(request);
            } catch (error) {
                // Retry only transient read failures while attempts remain
                if (
                    request.method !== "GET" ||
                    index >= retries ||
                    !(error instanceof EventbriteError) ||
                    !(error.status
                        ? TRANSIENT.has(error.status)
                        : ["TIMEOUT", "NETWORK_ERROR"].includes(error.code))
                )
                    throw error;

                // Respect provider delays and jitter the fallback to spread concurrent retries
                const delay =
                    error.retryAfterMs ??
                    Math.round((0.5 + Math.random()) * 250 * 2 ** index);

                // Return long waits to the caller without shortening the provider's delay
                if (delay > MAX_BACKOFF_MS) throw error;
                await pause(delay, request.signal);
            }
        }
    };
};

/**
 * Wait between reads without retaining listeners on a shared abort signal.
 *
 * @param delay - Number of milliseconds to wait before the next attempt.
 * @param signal - Optional caller cancellation signal.
 *
 * @returns A promise that resolves after the delay or rejects with the abort
 *     reason.
 */
const pause = (delay: number, signal?: AbortSignal | null): Promise<void> =>
    new Promise<void>((resolve, reject) => {
        // Avoid starting a timer if cancellation arrived between attempts
        signal?.throwIfAborted();

        /**
         * Cancel the pending retry immediately and propagate the caller's reason.
         */
        const abort = (): void => {
            clearTimeout(timer);
            reject(signal?.reason);
        };

        // Release the listener on normal completion so long imports do not accumulate them
        const timer = setTimeout(() => {
            signal?.removeEventListener("abort", abort);
            resolve();
        }, delay);
        signal?.addEventListener("abort", abort, { once: true });
    });
