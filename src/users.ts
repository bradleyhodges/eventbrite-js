import { ResourceApi } from "./baseApi";
import { path } from "./request";
import type { RequestOptions, Resource } from "./types";

export interface Email {
    email: string;
    primary: boolean;
    verified?: boolean;
}

export interface User extends Resource {
    name?: string;
    firstName?: string;
    lastName?: string;
    imageId?: string | null;
    isPublic?: boolean;
    emails?: Email[];
}

/** Resolve the current token owner or retrieve a user visible to that account. */
export class UserApi extends ResourceApi {
    /**
     * Identify the account represented by this client's bearer token.
     *
     * @param options - Expansions and request controls.
     *
     * @returns The signed-in user's profile, including email addresses when
     *     available.
     */
    me(options?: RequestOptions): Promise<User> {
        return this.api.get("/users/me/", options);
    }

    /**
     * Look up a profile using the current account's permissions.
     *
     * @param id - The Eventbrite user ID to look up.
     * @param options - Expansions and request controls.
     *
     * @returns The profile fields visible to the caller.
     */
    get(id: string, options?: RequestOptions): Promise<User> {
        return this.api.get(path`/users/${id}/`, options);
    }
}
