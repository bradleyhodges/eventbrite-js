import { EventbriteError } from "./errors";
import type { Page, PageQuery, Pagination } from "./types";

type Loader<T> = (query: PageQuery) => Promise<T>;

export interface PaginationOptions extends PageQuery {
    /** Stop after this many pages, even if more results are available. */
    maxPages?: number;
}

/**
 * Read one page at a time, preferring continuation tokens over page numbers.
 *
 * @param load - Fetch one page using the supplied query. Keep endpoint filters in
 *     this callback.
 * @param options - Choose a starting page or continuation, a page size and an
 *     optional page limit.
 *
 * @returns An async generator that stops at the end of the collection or at
 *     `maxPages`.
 *
 * @throws {RangeError} If a page number, size or limit is not a positive safe
 *     integer.
 * @throws {TypeError} If both a page and a continuation are supplied.
 * @throws {EventbriteError} If the provider returns invalid or repeating
 *     pagination metadata.
 *
 * @example
 * const pages = paginate(
 *     (query) => client.organizations.mine({ query }),
 *     { page_size: 25, maxPages: 4 },
 * );
 * for await (const page of pages) {
 *     await save(page.organizations);
 * }
 *
 * @remarks Validation starts on the first read. Breaking out of the loop stops
 *     further requests.
 */
export async function* paginate<T extends { pagination?: Pagination }>(
    load: Loader<T>,
    options: PaginationOptions = {},
): AsyncGenerator<T> {
    // Validate bounds and choose a single starting position before the first request
    const { maxPages, ...initial } = options;
    if (
        maxPages !== undefined &&
        (!Number.isSafeInteger(maxPages) || maxPages < 1)
    )
        throw new RangeError("maxPages must be a positive integer.");
    if (initial.page !== undefined && initial.continuation !== undefined)
        throw new TypeError(
            "Only one pagination starting position is allowed.",
        );
    for (const size of [initial.page, initial.page_size])
        if (size !== undefined && (!Number.isSafeInteger(size) || size < 1))
            throw new RangeError(
                "Page numbers and sizes must be positive integers.",
            );

    // A repeated token would otherwise keep a background import running indefinitely
    const seen = new Set<string>();
    if (initial.continuation) seen.add(initial.continuation);
    let query = initial;

    for (let count = 1; ; count++) {
        // Treat endpoints without paging metadata as a single complete result
        const page = await load(query);
        const meta = page.pagination;
        if (!meta) {
            yield page;
            return;
        }

        // Reject a repeated or malformed page before its rows reach the consumer
        const current = meta.pageNumber ?? query.page ?? 1;
        if (
            !Number.isSafeInteger(current) ||
            current < (query.page ?? 1) ||
            (meta.pageCount !== undefined &&
                (!Number.isSafeInteger(meta.pageCount) ||
                    meta.pageCount < 0)) ||
            (meta.hasMoreItems !== undefined &&
                typeof meta.hasMoreItems !== "boolean")
        )
            throw new EventbriteError("INVALID_PAGINATION");

        // Some older endpoints supply only page counts
        const more = meta.hasMoreItems ?? current < (meta.pageCount ?? current);
        if (!more || count === maxPages) {
            yield page;
            return;
        }

        // Reject a cursor cycle before delivering a duplicate page
        if (meta.continuation) {
            if (
                typeof meta.continuation !== "string" ||
                seen.has(meta.continuation)
            )
                throw new EventbriteError("INVALID_PAGINATION");
            seen.add(meta.continuation);
            query = {
                page_size: initial.page_size,
                continuation: meta.continuation,
            };
        } else {
            // Numeric fallback needs a page position or a known page count to make progress
            if (
                meta.pageNumber === undefined &&
                (query.continuation || meta.pageCount === undefined)
            )
                throw new EventbriteError("INVALID_PAGINATION");
            query = { page_size: initial.page_size, page: current + 1 };
        }

        // Wait for the consumer to request another page before starting more work
        yield page;
    }
}

/**
 * Stream individual records in provider order across consecutive pages.
 *
 * @param key - The camel-case collection name in each page.
 * @param load - Fetch one page using the supplied query. Keep endpoint filters in
 *     this callback.
 * @param options - Choose a starting page or continuation, a page size and an
 *     optional page limit.
 *
 * @returns An async generator that retains the current page and previously seen
 *     cursors.
 *
 * @throws {RangeError} If a page number, size or limit is not a positive safe
 *     integer.
 * @throws {TypeError} If both a page and a continuation are supplied.
 * @throws {EventbriteError} If the provider returns invalid or repeating
 *     pagination metadata.
 *
 * @example
 * const attendees = iterate("attendees", (query) =>
 *     client.attendees.listByEvent(eventId, {
 *         query: { ...query, status: "attending" },
 *     }),
 * );
 * for await (const attendee of attendees) {
 *     await save(attendee);
 * }
 */
export async function* iterate<Key extends string, Item>(
    key: Key,
    load: Loader<Page<Key, Item>>,
    options?: PaginationOptions,
): AsyncGenerator<Item> {
    for await (const page of paginate(load, options)) yield* page[key];
}
