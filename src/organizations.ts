import { CollectionService, filters, type ListEndpoint } from "./baseApi";
import type { PageOptions } from "./pagination";
import { path } from "./request";
import type { Resource } from "./types";
import type { User } from "./users";

export interface Organization extends Resource {
    name: string;
    image_id?: string | null;
    created?: string;
    parent_id?: string | null;
    locale?: string | null;
    vertical?: "Default" | "Music";
}

export interface Role extends Resource {
    organization_id: string;
    name: string;
    description: string;
    permissions?: string[];
    immutable?: boolean;
    grantable?: boolean;
    deletable?: boolean;
    permission_type?: "user" | "event";
    is_event_scoped?: boolean;
    is_temp_staff_role?: boolean;
}

export interface Member {
    _type?: string;
    role_summary?: string;
    immutable?: boolean;
    user_id?: string;
    user?: User;
    roles?: Role[];
    grants?: {
        id: string;
        grantee_id: string;
        grantee_type: string;
        role_id: string;
        user_id: string;
        organization_id?: string;
        event_id?: string;
        entity_type?: string;
        entity_id?: string | null;
    }[];
}

export type OrganizationListOptions = PageOptions & { user?: string };

/** List the current user's organisations or select another visible account by user ID. */
export class OrganizationsApi extends CollectionService<
    Organization,
    OrganizationListOptions
> {
    /** Treat an omitted user as the account bound to this client. */
    protected endpoint(options: OrganizationListOptions): ListEndpoint {
        const user = options.user === undefined ? "me" : options.user;
        return {
            path: path`/users/${user}/organizations/`,
            key: "organizations",
            params: filters(options, ["user"]),
        };
    }
}

export type MemberListOptions = PageOptions & { organization: string };

/** Inspect membership, roles and grants disclosed by the selected organisation. */
export class MembersApi extends CollectionService<Member, MemberListOptions> {
    /** Use the organisation ID, which is distinct from a public organiser profile ID. */
    protected endpoint(options: MemberListOptions): ListEndpoint {
        return {
            path: path`/organizations/${options.organization}/members/`,
            key: "members",
            params: filters(options, ["organization"]),
        };
    }
}

export type RoleListOptions = PageOptions & {
    organization: string;
    page?: never;
    limit?: never;
};

/** List the permissions assigned to roles in one organisation. */
export class RolesApi extends CollectionService<Role, RoleListOptions> {
    /** Roles use continuation tokens and may omit the total number of records. */
    protected endpoint(options: RoleListOptions): ListEndpoint {
        return {
            path: path`/organizations/${options.organization}/roles/`,
            key: "roles",
            size: "cursor",
            params: filters(options, ["organization"]),
        };
    }
}
