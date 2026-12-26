import type { TransportOptions } from "./http";

/**
 * Settings for one account. An explicit `token` bypasses all environment
 * defaults.
 */
export interface SdkConfig extends TransportOptions {
    /** Explicit owner or connected account token. Omit to use keys(). */
    token?: string;
    /** Trusted API root including the version. Requires an explicit token. */
    baseUrl?: string;
    /** Extra GET attempts, from zero to five. Defaults to two. */
    retries?: number;
}

export interface EventbriteKeys {
    readonly EVENTBRITE_API_KEY: string;
    readonly EVENTBRITE_CLIENT_SECRET?: string;
    readonly EVENTBRITE_PRIVATE_TOKEN?: string;
    readonly NEXT_PUBLIC_EVENTBRITE_PUBLIC_TOKEN?: string;
}