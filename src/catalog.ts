import { ResourceApi } from "./baseApi";
import { path } from "./request";
import type {
    Address,
    AddressInput,
    ListOptions,
    Page,
    RequestOptions,
    Resource,
} from "./types";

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
    ageRestriction?: string | null;
    capacity?: number | null;
    latitude?: string | null;
    longitude?: string | null;
}

export interface Format extends Resource {
    name: string;
    nameLocalized?: string;
    shortName?: string;
    shortNameLocalized?: string;
    locale?: string;
}

export interface Category extends Format {
    subcategories?: Subcategory[];
}

export interface Subcategory extends Format {
    parentCategory?: Category;
}

/** Keep venue writes scoped to their owning organization or existing venue. */
export class VenuesApi extends ResourceApi {
    /**
     * Resolve an event's venue reference to a physical location.
     *
     * @param id - The venue ID, such as an event's `venueId`.
     * @param options - Expansions and request controls.
     *
     * @returns The venue, its address and any available coordinates.
     */
    get(id: string, options?: RequestOptions): Promise<Venue> {
        return this.api.get(path`/venues/${id}/`, options);
    }

    /**
     * Find existing venues to reuse when setting up an event.
     *
     * @param organizationId - The organisation whose venues to search.
     * @param options - Page selection, expansions and request controls.
     *
     * @returns One page of venues with their Eventbrite IDs.
     */
    listByOrganization(
        organizationId: string,
        options?: ListOptions,
    ): Promise<Page<"venues", Venue>> {
        return this.api.list(
            path`/organizations/${organizationId}/venues/`,
            "venues",
            options,
        );
    }

    /**
     * Register a location for use across an organisation's events.
     *
     * @param organizationId - The organisation that will own the venue.
     * @param venue - Venue name and optional location details in API field names.
     * @param options - Expansions and request controls.
     *
     * @returns The saved venue with its new ID.
     */
    create(
        organizationId: string,
        venue: VenueInput,
        options?: RequestOptions,
    ): Promise<Venue> {
        return this.api.post(
            path`/organizations/${organizationId}/venues/`,
            { venue },
            options,
        );
    }

    /**
     * Change the shared venue record used by events at this location.
     *
     * @param id - The existing venue ID.
     * @param venue - Only the fields to change, using keys such as
     *     `age_restriction`.
     * @param options - Expansions and request controls.
     *
     * @returns The venue with the supplied changes applied.
     */
    update(
        id: string,
        venue: Partial<VenueInput>,
        options?: RequestOptions,
    ): Promise<Venue> {
        return this.api.post(path`/venues/${id}/`, { venue }, options);
    }
}

export class CategoriesApi extends ResourceApi {
    /**
     * Resolve the subject classification on an event.
     *
     * @param id - The event's category ID.
     * @param options - Expansions and request controls.
     *
     * @returns The category and any expanded subcategories.
     */
    get(id: string, options?: RequestOptions): Promise<Category> {
        return this.api.get(path`/categories/${id}/`, options);
    }

    /**
     * Find the available top-level subjects for an event.
     *
     * @param options - Page selection, expansions and request controls.
     *
     * @returns The categories and any locale or pagination metadata supplied.
     */
    list(options?: ListOptions): Promise<Page<"categories", Category>> {
        return this.api.list("/categories/", "categories", options);
    }

    /**
     * Look up a more specific subject within an event category.
     *
     * @param id - The event's subcategory ID.
     * @param options - Expansions and request controls.
     *
     * @returns The subcategory and its parent when expanded.
     */
    getSubcategory(id: string, options?: RequestOptions): Promise<Subcategory> {
        return this.api.get(path`/subcategories/${id}/`, options);
    }

    /**
     * Browse the available subjects across parent categories.
     *
     * @param options - Page selection, expansions and request controls.
     *
     * @returns The subcategories and any locale or pagination metadata supplied.
     */
    listSubcategories(
        options?: ListOptions,
    ): Promise<Page<"subcategories", Subcategory>> {
        return this.api.list("/subcategories/", "subcategories", options);
    }
}

export class FormatsApi extends ResourceApi {
    /**
     * Resolve an event's format to its display labels.
     *
     * @param id - The event's format ID.
     * @param options - Expansions and request controls.
     *
     * @returns The format with localised labels when available.
     */
    get(id: string, options?: RequestOptions): Promise<Format> {
        return this.api.get(path`/formats/${id}/`, options);
    }

    /**
     * Find the presentation formats available when classifying an event.
     *
     * @param options - Page selection, expansions and request controls.
     *
     * @returns The format catalogue, which may omit pagination metadata.
     */
    list(options?: ListOptions): Promise<Page<"formats", Format>> {
        return this.api.list("/formats/", "formats", options);
    }
}
