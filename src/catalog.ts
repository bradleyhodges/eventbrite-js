import { CollectionService, filters, type ListEndpoint } from "./baseApi";
import type { Controls } from "./expansions";
import type { PageOptions } from "./pagination";
import { path } from "./request";
import { type EventbriteResult, toResult } from "./result";
import type { Address, AddressInput, Resource } from "./types";

export interface VenueInput {
    name: string;
    address?: AddressInput;
    google_place_id?: string;
    organizer_id?: string;
    age_restriction?: string;
    capacity?: number;
}

export interface Venue extends Resource {
    name: string;
    address: Address;
    organizer_id?: string;
    user_id?: string;
    google_place_id?: string | null;
    places?: unknown[];
    age_restriction?: string | null;
    capacity?: number | null;
    latitude?: string | null;
    longitude?: string | null;
}

export interface Format extends Resource {
    name: string;
    name_localized?: string;
    short_name?: string;
    short_name_localized?: string;
    locale?: string;
}

export interface Category extends Format {
    subcategories?: Subcategory[];
}

export interface Subcategory extends Format {
    parent_category?: Category;
}

export type ListVenuesOptions = PageOptions & { organization: string };

/** Scope the venue list to an organisation and look up saved venues by ID. */
export class VenuesApi extends CollectionService<Venue, ListVenuesOptions> {
    /** Browse the organisation's reusable locations. */
    protected endpoint(options: ListVenuesOptions): ListEndpoint {
        return {
            path: path`/organizations/${options.organization}/venues/`,
            key: "venues",
            params: filters(options, ["organization"]),
        };
    }

    /** Resolve a venue reference to its address and available coordinates. */
    get(
        options: Controls & { venue: string },
    ): Promise<EventbriteResult<Venue>> {
        return toResult(() =>
            this.api.get<Venue>(path`/venues/${options.venue}/`, options),
        );
    }

    /** Register a venue for use across the organisation's events. */
    create(
        options: Controls & { organization: string; input: VenueInput },
    ): Promise<EventbriteResult<Venue>> {
        return toResult(() =>
            this.api.post<Venue>(
                path`/organizations/${options.organization}/venues/`,
                { venue: options.input },
                options,
            ),
        );
    }

    /** Change shared venue details for all events using this location. */
    update(
        options: Controls & { venue: string; input: Partial<VenueInput> },
    ): Promise<EventbriteResult<Venue>> {
        return toResult(() =>
            this.api.post<Venue>(
                path`/venues/${options.venue}/`,
                { venue: options.input },
                options,
            ),
        );
    }
}

export class CategoriesApi extends CollectionService<Category, PageOptions> {
    /** Browse top-level subjects, including any nested subcategories. */
    protected endpoint(options: PageOptions): ListEndpoint {
        return {
            path: "/categories/",
            key: "categories",
            params: filters(options, []),
        };
    }

    /** Resolve an event's subject classification by category ID. */
    get(
        options: Controls & { category: string },
    ): Promise<EventbriteResult<Category>> {
        return toResult(() =>
            this.api.get<Category>(
                path`/categories/${options.category}/`,
                options,
            ),
        );
    }
}

export class SubcategoriesApi extends CollectionService<
    Subcategory,
    PageOptions
> {
    /** Browse all subjects independently of their parent categories. */
    protected endpoint(options: PageOptions): ListEndpoint {
        return {
            path: "/subcategories/",
            key: "subcategories",
            params: filters(options, []),
        };
    }

    /** Resolve the `subcategory` record and any included parent category. */
    get(
        options: Controls & { subcategory: string },
    ): Promise<EventbriteResult<Subcategory>> {
        return toResult(() =>
            this.api.get<Subcategory>(
                path`/subcategories/${options.subcategory}/`,
                options,
            ),
        );
    }
}

export class FormatsApi extends CollectionService<Format, PageOptions> {
    /** Browse presentation formats available for an event. */
    protected endpoint(options: PageOptions): ListEndpoint {
        return {
            path: "/formats/",
            key: "formats",
            params: filters(options, []),
        };
    }

    /** Look up the display labels for an event format. */
    get(
        options: Controls & { format: string },
    ): Promise<EventbriteResult<Format>> {
        return toResult(() =>
            this.api.get<Format>(path`/formats/${options.format}/`, options),
        );
    }
}
