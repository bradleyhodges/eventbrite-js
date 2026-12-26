import { type EventbriteError, toEventbriteError } from "./errors";

/** Position and total reported by Eventbrite. Unknown values stay null. */
export interface EventbritePageMeta {
    page: number | null;
    limit: number | null;
    total: number | null;
    pageCount: number | null;
    hasMore: boolean | null;
    continuation: string | null;
    locale?: string;
}

export interface EventbriteFailure {
    data: null;
    error: EventbriteError;
    count: null;
    meta: null;
}

export interface EventbriteSuccess<T> {
    data: T;
    error: null;
    count: null;
    meta: null;
}

export interface EventbritePage<T> {
    data: T[];
    error: null;
    /** Total matching records across pages, when reported by Eventbrite. */
    count: number | null;
    meta: EventbritePageMeta;
}

export interface EventbriteCollection<T> extends EventbritePage<T> {
    /** The final position lets a bounded import resume without discarding rows. */
    meta: EventbritePageMeta & { pagesFetched: number };
}

export type EventbriteResult<T> = EventbriteSuccess<T> | EventbriteFailure;
export type EventbritePageResult<T> = EventbritePage<T> | EventbriteFailure;
export type EventbriteCollectionResult<T> =
    | EventbriteCollection<T>
    | EventbriteFailure;

/** Normalise expected request, parsing and validation failures at one boundary. */
export const failure = (error: unknown): EventbriteFailure => ({
    data: null,
    error: toEventbriteError(error),
    count: null,
    meta: null,
});

/** Include synchronous argument validation in the same result as the request. */
export const toResult = async <T>(
    operation: () => Promise<T>,
): Promise<EventbriteResult<T>> => {
    try {
        return {
            data: await operation(),
            error: null,
            count: null,
            meta: null,
        };
    } catch (error) {
        return failure(error);
    }
};

/** Narrow any service result to its typed failure. */
export const isEventbriteFailure = (
    result: EventbriteResult<unknown> | EventbritePageResult<unknown>,
): result is EventbriteFailure => result.error !== null;

/** Return the data or throw the original typed error for exception-based callers. */
export const unwrapEventbriteResult = <T>(
    result: { data: T; error: null } | EventbriteFailure,
): T => {
    if (result.error) throw result.error;
    return result.data;
};

/** Keep the complete page and metadata or throw its typed failure. */
export const unwrapEventbritePageResult = <T>(
    result: EventbritePageResult<T>,
): EventbritePage<T> => {
    if (result.error) throw result.error;
    return result;
};
