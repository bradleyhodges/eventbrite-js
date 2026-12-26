import type { TransportOptions } from "./http";

/** A private token for your own account or an OAuth grant for a connected account. */
export type EventbriteAuth =
    | { privateToken: string; accessToken?: never }
    | { accessToken: string; privateToken?: never };

/** Settings for one account. Omit both credential options to read EVENTBRITE_PRIVATE_TOKEN. */
export interface SdkConfig extends TransportOptions {
    /** Explicit credentials. Supply exactly one token and omit the top-level `token`. */
    auth?: EventbriteAuth;
    /** Shorthand for a private or OAuth access token. Omit when using `auth`. */
    token?: string;
    /** Trusted API root including the version. Requires an explicit token. */
    baseUrl?: string;
    /** Extra attempts for repeatable reads, from zero to five. Defaults to two. */
    retries?: number;
}

export interface EventbriteKeys {
    readonly EVENTBRITE_API_KEY: string;
    readonly EVENTBRITE_CLIENT_SECRET?: string;
    readonly EVENTBRITE_PRIVATE_TOKEN?: string;
    readonly NEXT_PUBLIC_EVENTBRITE_PUBLIC_TOKEN?: string;
}
