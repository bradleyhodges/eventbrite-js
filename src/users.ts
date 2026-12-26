import { ResourceApi } from "./baseApi";
import type { Controls } from "./expansions";
import { path } from "./request";
import { type EventbriteResult, toResult } from "./result";
import type { Resource } from "./types";

export interface Email {
    email: string;
    primary?: boolean;
    verified?: boolean;
}

export interface User extends Resource {
    name?: string;
    first_name?: string;
    last_name?: string;
    image_id?: string | null;
    is_public?: boolean;
    emails?: Email[];
}

/** Resolve the current token owner or retrieve a user visible to that account. */
export class UserApi extends ResourceApi {
    /**
     * Identify the account represented by this client's bearer token.
     *
     * @param options - Optional headers, deadline and cancellation signal.
     *
     * @returns The signed-in user's profile with any available email addresses.
     */
    me(options: Controls = {}): Promise<EventbriteResult<User>> {
        return toResult(() => this.api.get<User>("/users/me/", options));
    }

    /**
     * Look up a profile using the current account's permissions.
     *
     * @param options - The Eventbrite user ID and request controls.
     *
     * @returns The profile fields visible to the caller.
     */
    get(options: Controls & { user: string }): Promise<EventbriteResult<User>> {
        return toResult(() =>
            this.api.get<User>(path`/users/${options.user}/`, options),
        );
    }
}
