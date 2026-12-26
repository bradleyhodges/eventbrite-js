import {
    CollectionService,
    filters,
    type ListEndpoint,
    ResourceApi,
} from "./baseApi";
import type { Venue } from "./catalog";
import type { Event } from "./events";
import type { Controls, Expand, Expanded, ReadOptions } from "./expansions";
import type { Image } from "./media";
import type { PageOptions } from "./pagination";
import { path } from "./request";
import { type EventbriteResult, toResult } from "./result";
import type { Resource } from "./types";

export interface HoldInput {
    id?: string;
    event_id?: string;
    name?: string;
    abbreviation?: string;
    sort_order?: number;
    color?: string;
    quantity_total?: number;
    is_deleted?: boolean;
}

export interface Hold extends Resource {
    event_id: string;
    name: string;
    abbreviation?: string;
    sort_order?: number;
    color?: string;
    quantity_sold: number;
    quantity_total: number;
    quantity_pending: number;
}

export interface CapacityTier {
    resource_uri?: string;
    event_id: string;
    quantity_total: number;
    quantity_pending: number;
    quantity_sold: number;
    capacity_total: number;
    capacity_pending: number;
    capacity_sold: number;
    capacity_is_custom: boolean;
    holds?: Hold[];
}

export interface CapacityInput {
    capacity_total?: number | null;
    holds?: HoldInput[];
}

export class CapacityApi extends ResourceApi {
    /** Inspect event-wide inventory totals and any reserved holds. */
    get(
        options: Controls & { event: string },
    ): Promise<EventbriteResult<CapacityTier>> {
        return toResult(() =>
            this.api.get<CapacityTier>(
                path`/events/${options.event}/capacity_tier/`,
                options,
            ),
        );
    }

    /** Supply `capacity_total` when adding holds to an event without a capacity. */
    update(
        options: Controls & { event: string; input: CapacityInput },
    ): Promise<EventbriteResult<CapacityTier>> {
        return toResult(() =>
            this.api.post<CapacityTier>(
                path`/events/${options.event}/capacity_tier/`,
                { capacity_tier: options.input },
                options,
            ),
        );
    }
}

export interface InventoryInput {
    name: string;
    tier?: number;
    seatmap_number?: 0 | 1;
    sort_order?: number;
    color?: string;
    quantity_total?: number;
    count_against_event_capacity?: boolean;
    image_id?: string | null;
}

export type InventoryUpdate = Partial<
    Pick<
        InventoryInput,
        "name" | "sort_order" | "color" | "quantity_total" | "image_id"
    >
> & {
    capacity_total?: number;
    holds?: HoldInput[] | null;
};

export interface InventoryTier extends Resource {
    event_id: string;
    name: string;
    tier: number;
    seatmap_number?: number;
    sort_order?: number;
    color?: string;
    count_against_event_capacity?: boolean;
    image_id?: string | null;
    image?: Image | null;
    quantity_held?: number;
    quantity_sold: number;
    quantity_total: number;
    quantity_pending: number;
    capacity_total: number;
    ticket_class_ids?: string[];
    holds?: Hold[] | null;
}

type SingleTier<E extends Expand<"inventory_tier"> | undefined = undefined> = {
    inventory_tier: Expanded<InventoryTier, "inventory_tier", E>;
};
type MultipleTiers = { inventory_tiers: InventoryTier[] };
type TierOptions = Controls & { event: string; inventoryTier: string };
export type ListInventoryTiersOptions = PageOptions &
    ReadOptions<"inventory_tier"> & {
        event: string;
        seatmap_number?: number;
        count_against_event_capacity?: boolean;
    };

/** Single and bulk tier operations share a route and have distinct native envelopes. */
export class InventoryTiersApi extends CollectionService<
    InventoryTier,
    ListInventoryTiersOptions
> {
    /** Filter allocations by seat map or contribution to event capacity. */
    protected endpoint(options: ListInventoryTiersOptions): ListEndpoint {
        return {
            path: path`/events/${options.event}/inventory_tiers/`,
            key: "inventory_tiers",
            params: filters(
                options,
                ["event"],
                ["seatmap_number", "count_against_event_capacity"],
            ),
            kind: "inventory_tier",
        };
    }

    /** Inspect one allocation and optionally expand its image. */
    get<const E extends Expand<"inventory_tier"> | undefined = undefined>(
        options: TierOptions & { expand?: E },
    ): Promise<EventbriteResult<SingleTier<E>>> {
        return toResult(() =>
            this.api.get<SingleTier<E>>(
                path`/events/${options.event}/inventory_tiers/${options.inventoryTier}/`,
                options,
                undefined,
                "inventory_tier",
            ),
        );
    }

    /** Allocate inventory to a new tier under `inventory_tier`. */
    create(
        options: Controls & { event: string; input: InventoryInput },
    ): Promise<EventbriteResult<SingleTier>> {
        return toResult(() =>
            this.api.post<SingleTier>(
                path`/events/${options.event}/inventory_tiers/`,
                { inventory_tier: options.input },
                options,
            ),
        );
    }

    /** Create multiple tiers in one call with no existing tier IDs. */
    createMany(
        options: Controls & { event: string; input: readonly InventoryInput[] },
    ): Promise<EventbriteResult<MultipleTiers>> {
        return toResult(() =>
            this.api.post<MultipleTiers>(
                path`/events/${options.event}/inventory_tiers/`,
                { inventory_tiers: options.input },
                options,
            ),
        );
    }

    /** Adjust one allocation or reassign quantities between holds. */
    update(
        options: TierOptions & { input: InventoryUpdate },
    ): Promise<EventbriteResult<SingleTier>> {
        return toResult(() =>
            this.api.post<SingleTier>(
                path`/events/${options.event}/inventory_tiers/${options.inventoryTier}/`,
                { inventory_tier: options.input },
                options,
            ),
        );
    }

    /**
     * Modify several existing allocations in a single request.
     *
     * @param options - Event ID and changes identified by each tier's existing ID.
     *
     * @returns Updated tiers under `inventory_tiers`, or a service error.
     *
     * @example
     * await client.inventoryTiers.updateMany({
     *     event,
     *     input: [
     *         { id: floorId, sort_order: 1 },
     *         { id: balconyId, sort_order: 2 },
     *     ],
     * });
     */
    updateMany(
        options: Controls & {
            event: string;
            input: readonly (InventoryUpdate & { id: string })[];
        },
    ): Promise<EventbriteResult<MultipleTiers>> {
        return toResult(() =>
            this.api.post<MultipleTiers>(
                path`/events/${options.event}/inventory_tiers/`,
                { inventory_tiers: options.input },
                options,
            ),
        );
    }

    /** Remove an allocation and preserve the provider's boolean or string deletion flag. */
    delete(
        options: TierOptions,
    ): Promise<EventbriteResult<{ deleted: boolean | string }>> {
        return toResult(() =>
            this.api.remove<{ deleted: boolean | string }>(
                path`/events/${options.event}/inventory_tiers/${options.inventoryTier}/`,
                options,
            ),
        );
    }
}

export interface BasicInventoryInfo {
    has_inventory_tiers: boolean;
    has_add_ons: boolean;
    has_ticket_classes: boolean;
    has_donations: boolean;
    has_ticket_rules: boolean;
    has_admission_tiers: boolean;
    has_holds: boolean;
}

export interface SeatMap {
    id?: string;
    name: string | null;
    event_id: string;
    venue_id: string;
    capacity: number;
    event?: Event | null;
    venue?: Venue | null;
    basic_inventory_info?: BasicInventoryInfo;
    thumbnail_url?: string | null;
}

/** Eventbrite needs a venue identifier or a venue name to resolve reusable layouts. */
export type ListSeatMapsOptions = ReadOptions<"seatmap"> & {
    organization: string;
    page?: never;
    continuation?: never;
    limit?: never;
} & (
        | { venue_id: string; venue_name_filter?: string }
        | { venue_id?: string; venue_name_filter: string }
    );

export class SeatMapsApi extends CollectionService<
    SeatMap,
    ListSeatMapsOptions
> {
    /** Eventbrite currently returns all matching layouts in a single response. */
    protected endpoint(options: ListSeatMapsOptions): ListEndpoint {
        return {
            path: path`/organizations/${options.organization}/seatmaps/`,
            key: "seatmaps",
            params: filters(
                options,
                ["organization"],
                ["venue_id", "venue_name_filter"],
            ),
            size: "unpaged",
            kind: "seatmap",
        };
    }

    /** Copy a reusable seating layout into an event. */
    create(
        options: Controls & {
            event: string;
            input: { source_seatmap_id: string };
        },
    ): Promise<EventbriteResult<SeatMap>> {
        return toResult(() =>
            this.api.post<SeatMap>(
                path`/events/${options.event}/seatmaps/`,
                options.input,
                options,
            ),
        );
    }
}
