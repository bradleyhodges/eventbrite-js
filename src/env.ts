import type { EventbriteKeys } from "./types/sdk";

/**
 * Read app credentials for OAuth without validating secrets at import time.
 * An API client using only a private token does not need the app key.
 *
 * @returns The app key and any optional credentials present on the server.
 *
 * @throws {TypeError} If the application key is missing or blank.
 */
export const keys = (): EventbriteKeys => {
    // Never include secret values in configuration errors
    const appKey = process.env.EVENTBRITE_API_KEY?.trim();
    if (!appKey) throw new TypeError("An Eventbrite API key is required.");

    return {
        EVENTBRITE_API_KEY: appKey,
        EVENTBRITE_CLIENT_SECRET:
            process.env.EVENTBRITE_CLIENT_SECRET?.trim() || undefined,
        EVENTBRITE_PRIVATE_TOKEN:
            process.env.EVENTBRITE_PRIVATE_TOKEN?.trim() || undefined,
        NEXT_PUBLIC_EVENTBRITE_PUBLIC_TOKEN:
            process.env.NEXT_PUBLIC_EVENTBRITE_PUBLIC_TOKEN?.trim() ||
            undefined,
    };
};
