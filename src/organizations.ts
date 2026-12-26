import { ResourceApi } from "./baseApi";
import { path } from "./request";
import type { ListOptions, Page, Resource } from "./types";
import type { User } from "./users";

export interface Organization extends Resource {
    name: string;
    imageId?: string | null;
    locale?: string;
    vertical?: "Default" | "Music";
}

export interface Role extends Resource {
    organizationId: string;
    name: string;
    description: string;
    permissions?: string[];
    immutable?: boolean;
    grantable?: boolean;
    deletable?: boolean;
    permissionType?: string;
}

export interface Member {
    userId?: string;
    user?: User;
    roles?: Role[];
    grants?: {
        id: string;
        granteeId: string;
        granteeType: string;
        roleId: string;
        userId: string;
        organizationId?: string;
        eventId?: string;
        entityType?: string;
    }[];
}

/** Resolve membership with the bound user's permissions. */
export class OrganizationsApi extends ResourceApi {
    /**
     * Find the organisations available to the token owner.
     *
     * @param options - Page selection, expansions and request controls.
     *
     * @returns One page of organisations whose IDs can scope subsequent requests.
     */
    mine(options?: ListOptions): Promise<Page<"organizations", Organization>> {
        return this.api.list(
            "/users/me/organizations/",
            "organizations",
            options,
        );
    }

    /**
     * Look up another user's visible memberships with the current token.
     *
     * @param userId - The user whose memberships to inspect.
     * @param options - Page selection, expansions and request controls.
     *
     * @returns One page of organisations visible to the caller.
     */
    getByUser(
        userId: string,
        options?: ListOptions,
    ): Promise<Page<"organizations", Organization>> {
        return this.api.list(
            path`/users/${userId}/organizations/`,
            "organizations",
            options,
        );
    }

    /**
     * Inspect who belongs to an organisation and how access is assigned.
     *
     * @param organizationId - The organisation whose membership to inspect.
     * @param options - Page selection, expansions and request controls.
     *
     * @returns One page of members with any roles and grants supplied by
     *     Eventbrite.
     */
    members(
        organizationId: string,
        options?: ListOptions,
    ): Promise<Page<"members", Member>> {
        return this.api.list(
            path`/organizations/${organizationId}/members/`,
            "members",
            options,
        );
    }

    /**
     * Find the roles defined for an organisation.
     *
     * @param organizationId - The organisation whose roles to inspect.
     * @param options - Page selection, expansions and request controls.
     *
     * @returns One page of roles and any permissions disclosed for each role.
     */
    roles(
        organizationId: string,
        options?: ListOptions,
    ): Promise<Page<"roles", Role>> {
        return this.api.list(
            path`/organizations/${organizationId}/roles/`,
            "roles",
            options,
        );
    }
}
