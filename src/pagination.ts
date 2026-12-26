import { EventbriteError, isRecord } from "./errors";
import type { Controls } from "./expansions";
import {
    type EventbriteCollectionResult,
    type EventbritePage,
    type EventbritePageMeta,
    failure,
} from "./result";
import type { PageQuery } from "./types";

/** Use one position at a time. Omit both to read the first page. */
export type PageOptions = Controls & {
    /** Request a page size supported by this endpoint. This does not cap an entire export. */
    limit?: number;
} & (
        | { page?: number; continuation?: never }
        | { continuation: string; page?: never }
    );
export interface PaginationOptions {
    /** Optional ceiling for a bounded import, starting at the supplied position. */
    maxPages?: number;
}
export type PageSize = "variable" | 50 | "unpaged" | "cursor";

/** Only supported query parameters may reach the provider. */
export const pageQuery = (
    options: PageOptions,
    size: PageSize = 50,
): PageQuery => {
    const { page, continuation, limit } = options;
    if (
        page !== undefined &&
        (continuation !== undefined ||
            size === "cursor" ||
            size === "unpaged" ||
            !positive(page))
    )
        throw new EventbriteError("INVALID_PAGINATION");
    if (
        continuation !== undefined &&
        (size === "unpaged" ||
            typeof continuation !== "string" ||
            !continuation.trim())
    )
        throw new EventbriteError("INVALID_PAGINATION");
    if (
        limit !== undefined &&
        (!positive(limit) || (size !== "variable" && limit !== size))
    )
        throw new EventbriteError("UNSUPPORTED_PAGE_SIZE");

    return {
        page,
        continuation,
        page_size: size === "variable" ? limit : undefined,
    };
};

const positive = (n: number): boolean => Number.isSafeInteger(n) && n > 0;

/** Read counts without conflating a missing total with a known empty list. */
const integer = (value: unknown, min: number): number | null => {
    if (value == null) return null;
    if (
        typeof value !== "number" ||
        !Number.isSafeInteger(value) ||
        value < min
    )
        throw new EventbriteError("INVALID_PAGINATION");
    return value;
};

/** Check the provider envelope without copying or renaming individual records. */
export const parsePage = <T>(
    result: unknown,
    key: string,
    position: PageQuery,
    size?: PageSize,
): EventbritePage<T> => {
    if (!isRecord(result)) throw new EventbriteError("INVALID_RESPONSE");
    const rows: unknown = result[key];
    if (!Array.isArray(rows) || !rows.every(isRecord))
        throw new EventbriteError("INVALID_RESPONSE");

    // Pricing can supply the same metadata beside the collection
    const source = "pagination" in result ? result.pagination : result;
    if (!isRecord(source)) throw new EventbriteError("INVALID_PAGINATION");
    const count = integer(source.object_count, 0);
    const pageCount = integer(source.page_count, 0);

    // A cursor can resume at any position, so never infer a page number from it
    const expectedPage =
        position.continuation === undefined ? (position.page ?? 1) : null;

    // Numeric pagination can omit page_number. Keep the effective position for checkpoints
    const page =
        integer(source.page_number, 1) ??
        (pageCount !== null ? expectedPage : null);

    // Check even the implicit first page, except on routes that reject numeric positions
    if (
        size !== "cursor" &&
        size !== "unpaged" &&
        page !== null &&
        expectedPage !== null &&
        page !== expectedPage
    )
        throw new EventbriteError("INVALID_PAGINATION");

    const limit = integer(source.page_size, 1);
    const token = source.continuation ?? null;
    // Webhook lists can return null. Infer the next page from a cursor or the page count
    const more = source.has_more_items ?? undefined;
    if (
        (token !== null && (typeof token !== "string" || !token.trim())) ||
        (more !== undefined && typeof more !== "boolean")
    )
        throw new EventbriteError("INVALID_PAGINATION");

    // An explicit end wins over a leftover cursor or a stale page count
    const numbered =
        page !== null && pageCount !== null ? page < pageCount : null;
    const hasMore = more ?? (token ? true : numbered);
    if (
        hasMore &&
        (size === "unpaged" ||
            (!token && (size === "cursor" || page === null)) ||
            token === position.continuation)
    )
        throw new EventbriteError("INVALID_PAGINATION");
    const meta: EventbritePageMeta = {
        page,
        limit,
        total: count,
        pageCount,
        hasMore,
        continuation: hasMore ? token : null,
    };
    if (typeof result.locale === "string") meta.locale = result.locale;
    return { data: rows as T[], count, error: null, meta };
};

type Loader<T> = (position: PageOptions) => Promise<EventbritePage<T>>;

/** Fail before fetching another page or delivering another buffered record. */
const checkSignal = (signal: Controls["signal"]): void => {
    if (signal?.aborted) throw new EventbriteError("ABORTED");
};

/**
 * Request pages on demand. Keep the original filters in the loader and never
 * guess at a numeric offset after a cursor-only response.
 */
export async function* paginate<T>(
    load: Loader<T>,
    options: PageOptions & PaginationOptions = {},
): AsyncGenerator<EventbritePage<T>> {
    const { maxPages, signal } = options;
    if (maxPages !== undefined && !positive(maxPages))
        throw new EventbriteError("INVALID_PAGINATION");
    const seen = new Set<string>();
    let lastNumber = 0;
    if (options.continuation) seen.add(options.continuation);
    let position: PageOptions = options;
    for (let n = 1; ; n++) {
        checkSignal(signal);
        const page = await load(position);
        checkSignal(signal);
        const { meta } = page;

        // Detect loops before exposing duplicate rows, including a cycle back to the initial token
        if (meta.continuation && seen.has(meta.continuation))
            throw new EventbriteError("INVALID_PAGINATION");
        // A cursor may switch back to numbered pages. Never deliver a previous page twice
        if (meta.page !== null) {
            if (meta.page <= lastNumber)
                throw new EventbriteError("INVALID_PAGINATION");
            lastNumber = meta.page;
        }
        yield page;
        if (!meta.hasMore || n === maxPages) return;
        if (meta.continuation) {
            seen.add(meta.continuation);
            position = { continuation: meta.continuation };
        } else {
            position = { page: lastNumber + 1 };
        }
    }
}

/** Stream in provider order, keeping only the current page and cycle guards. */
export async function* streamPages<T>(
    pages: AsyncIterable<EventbritePage<T>>,
    signal?: AbortSignal | null,
): AsyncGenerator<T> {
    for await (const page of pages) {
        for (const row of page.data) {
            checkSignal(signal);
            yield row;
        }
    }
}

/** Collect pages atomically. A later failure never returns partial data as a success. */
export const collectPages = async <T>(
    pages: AsyncIterable<EventbritePage<T>>,
): Promise<EventbriteCollectionResult<T>> => {
    const data: T[] = [];
    let pagesFetched = 0;
    let last: EventbritePageMeta | undefined;
    let count: number | null = null;
    try {
        for await (const page of pages) {
            for (const row of page.data) data.push(row);
            pagesFetched++;
            last = page.meta;
            count = page.count ?? count;
        }
        if (!last) throw new EventbriteError("INVALID_PAGINATION");
        return {
            data,
            count,
            error: null,
            meta: { ...last, total: count, pagesFetched },
        };
    } catch (error) {
        return failure(error);
    }
};
