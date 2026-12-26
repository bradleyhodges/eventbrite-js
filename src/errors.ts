export type ArgumentErrors = Record<string, string[]>;

const RFC850_DATE =
    /^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), (\d{2})-([A-Z][a-z]{2})-(\d{2}) (\d{2}:\d{2}:\d{2}) GMT$/;
const ASCTIME_DATE =
    /^([A-Z][a-z]{2}) ([A-Z][a-z]{2}) ([ \d]\d) (\d{2}:\d{2}:\d{2}) (\d{4})$/;

/**
 * A provider or SDK failure with no original request, headers or body attached.
 *
 * Use `code` for programmatic handling and `retryAfterMs` to schedule a later
 * read. Provider descriptions and field messages may still contain user data.
 */
export class EventbriteError extends Error {
    readonly name = "EventbriteError";
    readonly status?: number;
    readonly code: string;
    readonly description?: string;
    readonly argumentErrors?: ArgumentErrors;
    readonly retryAfterMs?: number;
    readonly requestId?: string;
    /** Attempts sent by the transport, including the first request. */
    readonly attempts?: number;

    /**
     * Build a stable error message from a provider or SDK code.
     *
     * @param code - The identifier used to classify the failure.
     * @param details - Optional redacted diagnostics and retry timing.
     */
    constructor(
        code: string,
        details: {
            status?: number;
            description?: string;
            argumentErrors?: ArgumentErrors;
            retryAfterMs?: number;
            requestId?: string;
            attempts?: number;
        } = {},
    ) {
        super(`Eventbrite request failed (${code}).`);
        this.code = code;
        this.status = details.status;
        this.description = details.description;
        this.argumentErrors = details.argumentErrors;
        this.retryAfterMs = details.retryAfterMs;
        this.requestId = details.requestId;
        this.attempts = details.attempts;
    }
}

/**
 * Preserve SDK diagnostics when converting a throwing operation to a result.
 * Untrusted exception messages and causes may contain URLs or credentials.
 *
 * @param error - A value caught at a request or service boundary.
 *
 * @returns A typed failure for the caller.
 */
export const toEventbriteError = (error: unknown): EventbriteError => {
    if (error instanceof EventbriteError) return error;
    if (error instanceof Error && error.name === "AbortError")
        return new EventbriteError("ABORTED");
    if (error instanceof TypeError || error instanceof RangeError)
        return new EventbriteError("VALIDATION_ERROR");
    return new EventbriteError("UNKNOWN_ERROR");
};

export const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Extract supported diagnostics without attaching the provider response.
 *
 * @param response - The unsuccessful response with its status and headers.
 * @param data - The parsed body, if available.
 * @param credentials - Request secrets to remove from reflected values.
 * @param attempts - Number of requests already sent.
 * @param now - Current time in milliseconds for date-based retry headers.
 *
 * @returns An error with selected fields and any applicable retry delay.
 */
export const responseError = (
    response: Response,
    data: unknown,
    credentials: readonly string[],
    attempts: number,
    now: number,
): EventbriteError => {
    // Handle proxy errors and malformed payloads without assuming a v3 error object
    const body = isRecord(data) ? data : {};
    const redact = createRedactor(credentials);

    // Keep unexpected provider text out of the exception message
    const code =
        typeof body.error === "string" && /^[\w.-]{1,100}$/.test(body.error)
            ? redact(body.error)
            : "HTTP_ERROR";
    const requestId = response.headers.get("x-request-id");

    // Prefer Retry-After and consult rate-limit buckets only for throttled requests
    const retryAfterMs =
        parseRetryAfter(response.headers.get("retry-after"), now) ??
        (response.status === 429
            ? resetDelay(response.headers.get("x-rate-limit"))
            : undefined);

    return new EventbriteError(code, {
        attempts,
        status: response.status,
        description:
            typeof body.error_description === "string"
                ? redact(body.error_description)
                : undefined,
        argumentErrors: readArgumentErrors(body.error_detail, redact),
        requestId: requestId ? redact(requestId) : undefined,
        retryAfterMs,
    });
};

type Redactor = (value: string) => string;

/** Prepare the raw, URI and form representations once for all diagnostics on this response. */
const createRedactor = (credentials: readonly string[]): Redactor => {
    const variants = new Set<string>();
    for (const credential of credentials) {
        if (!credential) continue;

        // Match the OAuth form encoder, including punctuation that encodeURIComponent leaves intact
        const form = new URLSearchParams({ "": credential });
        variants.add(credential);
        // An empty field name leaves just the leading "=" before the encoded value
        variants.add(form.toString().slice(1));

        // URLSearchParams normalises unmatched surrogates before URI encoding
        const value = form.get("") ?? credential;
        const encoded = encodeURIComponent(value);
        variants.add(value);
        variants.add(encoded);
        variants.add(encoded.replaceAll("%20", "+"));
    }

    // A shorter credential may be a prefix of another credential on the same request
    const secrets = [...variants].sort(
        (a: string, b: string) => b.length - a.length,
    );
    return (value: string): string => {
        let result = value;
        for (const secret of secrets)
            result = result.replaceAll(secret, "[redacted]");
        return result;
    };
};

/** Keep only field names and string messages from the provider's argument errors. */
const readArgumentErrors = (
    detail: unknown,
    redact: Redactor,
): ArgumentErrors | undefined => {
    if (!isRecord(detail) || !isRecord(detail.ARGUMENTS_ERROR))
        return undefined;

    // Field names can echo request values just as messages can
    const entries: [string, string[]][] = [];
    for (const [field, messages] of Object.entries(detail.ARGUMENTS_ERROR)) {
        const errors: string[] = [];
        entries.push([redact(field), errors]);
        if (!Array.isArray(messages)) continue;

        for (const message of messages)
            if (typeof message === "string") errors.push(redact(message));
    }
    return Object.fromEntries(entries);
};

/**
 * Find the earliest time when all exhausted rate limits should have reset.
 *
 * @param header - The sensitive rate-limit header, which can include credentials.
 *
 * @returns The longest exhausted bucket delay in milliseconds, or `undefined` if
 *     none is available.
 */
const resetDelay = (header: string | null): number | undefined => {
    if (!header) return undefined;

    // Discard bucket identifiers and ignore limits that still have capacity
    let delay: number | undefined;
    for (const [, used, limit, seconds] of header.matchAll(
        /(\d+)\/(\d+)\s+reset=(\d+)s/g,
    )) {
        if (Number(used) >= Number(limit))
            delay = Math.max(delay ?? 0, Number(seconds) * 1000);
    }
    return delay;
};

/**
 * Convert both HTTP forms of Retry-After to a relative delay.
 *
 * @param header - The provider's delay in seconds or an HTTP date.
 * @param now - Current time in milliseconds.
 *
 * @returns A non-negative millisecond delay, or `undefined` for a missing or
 *     invalid value.
 */
const parseRetryAfter = (
    header: string | null,
    now: number,
): number | undefined => {
    // Convert integer delays directly before trying the date parser
    if (!header) return undefined;
    if (/^\d+$/.test(header)) return Number(header) * 1000;

    // Round-trip the HTTP date to reject values like "0.5" and impossible calendar dates
    const canonical = normaliseHttpDate(header, now);
    const deadline = new Date(canonical);
    if (
        !Number.isFinite(deadline.getTime()) ||
        deadline.toUTCString() !== canonical
    )
        return undefined;

    return Math.max(0, deadline.getTime() - now);
};

/** Convert the two legacy HTTP date formats to the same GMT form as IMF-fixdate. */
const normaliseHttpDate = (header: string, now: number): string => {
    if (header[3] === ",") return header;

    // RFC 9110 interprets a two-digit year at most 50 years into the future
    const legacy = RFC850_DATE.exec(header);
    if (legacy) {
        const [, weekday, day, month, shortYear, time] = legacy;
        const latest = new Date(now).getUTCFullYear() + 50;
        const year = latest - ((latest - Number(shortYear)) % 100);
        return `${weekday?.slice(0, 3)}, ${day} ${month} ${year} ${time} GMT`;
    }

    // An asctime date is UTC even though it carries no timezone suffix
    const local = ASCTIME_DATE.exec(header);
    if (!local) return header;
    const [, weekday, month, day, time, year] = local;
    return `${weekday}, ${day?.replace(" ", "0")} ${month} ${year} ${time} GMT`;
};
