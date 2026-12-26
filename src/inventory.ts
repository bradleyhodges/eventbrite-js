import { ResourceApi } from "./baseApi";
import { path } from "./request";
import type { ListOptions, Page, RequestOptions, Resource } from "./types";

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
    eventId: string;
    name: string;
    abbreviation?: string;
    sortOrder?: number;
    color?: string;
    quantitySold: number;
    quantityTotal: number;
    quantityPending: number;
}

export interface CapacityTier {
    eventId: string;
    quantityTotal: number;
    quantityPending: number;
    quantitySold: number;
    capacityTotal: number;
    capacityPending: number;
    capacitySold: number;
    capacityIsCustom: boolean;
    holds?: Hold[];
}

export interface CapacityInput {
    capacity_total?: number | null;
    holds?: HoldInput[];
}

export class CapacityApi extends ResourceApi {
    /**
     * Check event-wide capacity and ticket commitments.
     *
     * @param eventId - The event whose overall capacity to inspect.
     * @param options - Expansions and request controls.
     *
     * @returns Totals for sold and pending inventory, with holds when available.
     */
    get(eventId: string, options?: RequestOptions): Promise<CapacityTier> {
        return this.api.get(path`/events/${eventId}/capacity_tier/`, options);
    }

    /**
     * Change the overall event capacity or its reserved quantities.
     *
     * @param eventId - The event whose capacity to change.
     * @param tier - Capacity and hold changes. Supply `capacity_total` when
     *     adding holds to an event without a capacity.
     * @param options - Expansions and request controls.
     *
     * @returns The revised capacity and inventory totals.
     */
    update(
        eventId: string,
        tier: CapacityInput,
        options?: RequestOptions,
    ): Promise<CapacityTier> {
        return this.api.post(
            path`/events/${eventId}/capacity_tier/`,
            { capacity_tier: tier },
            options,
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
    eventId: string;
    name: string;
    tier: number;
    seatmapNumber?: number;
    sortOrder?: number;
    color?: string;
    countAgainstEventCapacity?: boolean;
    imageId?: string | null;
    quantityHeld?: number;
    quantitySold: number;
    quantityTotal: number;
    quantityPending: number;
    capacityTotal: number;
    ticketClassIds?: string[];
    holds?: Hold[] | null;
}

type SingleTier = { inventoryTier: InventoryTier };
type MultipleTiers = { inventoryTiers: InventoryTier[] };

/** Keep the distinct single and bulk envelopes required by the shared tier endpoint. */
export class InventoryTiersApi extends ResourceApi {
    /**
     * Inspect a single allocation of event inventory.
     *
     * @param eventId - The event that owns the inventory.
     * @param id - The inventory tier ID within the event.
     * @param options - Expansions and request controls.
     *
     * @returns The tier under `inventoryTier`, including available quantity
     *     details.
     */
    get(
        eventId: string,
        id: string,
        options?: RequestOptions,
    ): Promise<SingleTier> {
        return this.api.get(
            path`/events/${eventId}/inventory_tiers/${id}/`,
            options,
        );
    }

    /**
     * Find allocations that contribute to an event's inventory.
     *
     * @param eventId - The event that owns the inventory.
     * @param options - Filter by seat map number or contribution to event
     *     capacity.
     *
     * @returns One page of tiers under `inventoryTiers`.
     */
    listByEvent(
        eventId: string,
        options?: ListOptions<{
            seatmap_number?: number;
            count_against_event_capacity?: boolean;
        }>,
    ): Promise<Page<"inventoryTiers", InventoryTier>> {
        return this.api.list(
            path`/events/${eventId}/inventory_tiers/`,
            "inventoryTiers",
            options,
        );
    }

    /**
     * Allocate inventory to a new tier.
     *
     * @param eventId - The event that owns the inventory.
     * @param tier - The tier name and optional allocation and display settings.
     * @param options - Expansions and request controls.
     *
     * @returns The created tier under `inventoryTier`.
     */
    create(
        eventId: string,
        tier: InventoryInput,
        options?: RequestOptions,
    ): Promise<SingleTier> {
        return this.api.post(
            path`/events/${eventId}/inventory_tiers/`,
            { inventory_tier: tier },
            options,
        );
    }

    /**
     * Create several named allocations for one event in a single request.
     *
     * @param eventId - The event that owns the inventory.
     * @param tiers - New tier definitions without existing IDs.
     * @param options - Expansions and request controls.
     *
     * @returns The created tiers under `inventoryTiers`.
     */
    createMany(
        eventId: string,
        tiers: readonly InventoryInput[],
        options?: RequestOptions,
    ): Promise<MultipleTiers> {
        return this.api.post(
            path`/events/${eventId}/inventory_tiers/`,
            { inventory_tiers: tiers },
            options,
        );
    }

    /**
     * Adjust an allocation or the holds within it.
     *
     * @param eventId - The event that owns the inventory.
     * @param id - The inventory tier ID within the event.
     * @param tier - Changes to the tier. Supply `capacity_total` when
     *     reallocating quantities between holds.
     * @param options - Expansions and request controls.
     *
     * @returns The saved tier under `inventoryTier`.
     */
    update(
        eventId: string,
        id: string,
        tier: InventoryUpdate,
        options?: RequestOptions,
    ): Promise<SingleTier> {
        return this.api.post(
            path`/events/${eventId}/inventory_tiers/${id}/`,
            { inventory_tier: tier },
            options,
        );
    }

    /**
     * Modify multiple existing tiers in a single request.
     *
     * @param eventId - The event that owns the inventory.
     * @param tiers - Changes for each tier, identified by its existing ID.
     * @param options - Expansions and request controls.
     *
     * @returns The saved tiers under `inventoryTiers`.
     *
     * @example
     * await client.inventoryTiers.updateMany(eventId, [
     *     { id: floorId, sort_order: 1 },
     *     { id: balconyId, sort_order: 2 },
     * ]);
     */
    updateMany(
        eventId: string,
        tiers: readonly (InventoryUpdate & { id: string })[],
        options?: RequestOptions,
    ): Promise<MultipleTiers> {
        // The bulk route uses each tier ID to distinguish updates from creations
        return this.api.post(
            path`/events/${eventId}/inventory_tiers/`,
            { inventory_tiers: tiers },
            options,
        );
    }

    /**
     * Remove an inventory tier from an event.
     *
     * @param eventId - The event that owns the inventory.
     * @param id - The inventory tier ID within the event.
     * @param options - Expansions and request controls.
     *
     * @returns The `deleted` flag, which Eventbrite may encode as a string.
     */
    delete(
        eventId: string,
        id: string,
        options?: RequestOptions,
    ): Promise<{ deleted: boolean | string }> {
        return this.api.remove(
            path`/events/${eventId}/inventory_tiers/${id}/`,
            options,
        );
    }
}

export interface SeatMap {
    id?: string;
    name: string | null;
    eventId: string;
    venueId: string;
    capacity: number;
    thumbnailUrl?: string | null;
}

export class SeatMapsApi extends ResourceApi {
    /**
     * Find seating layouts that can be reused for an event.
     *
     * @param organizationId - The organisation that manages the layouts.
     * @param options - Venue ID or venue name filter and page selection.
     *
     * @returns One page of layouts under `seatmaps`.
     */
    listByOrganization(
        organizationId: string,
        options?: ListOptions<{
            venue_id?: string;
            venue_name_filter?: string;
        }>,
    ): Promise<Page<"seatmaps", SeatMap>> {
        return this.api.list(
            path`/organizations/${organizationId}/seatmaps/`,
            "seatmaps",
            options,
        );
    }

    /**
     * Copy an existing seating layout to an event.
     *
     * @param eventId - The event receiving the copy.
     * @param sourceSeatmapId - The ID of the existing layout to copy.
     * @param options - Expansions and request controls.
     *
     * @returns The seat map associated with the destination event.
     */
    create(
        eventId: string,
        sourceSeatmapId: string,
        options?: RequestOptions,
    ): Promise<SeatMap> {
        return this.api.post(
            path`/events/${eventId}/seatmaps/`,
            { source_seatmap_id: sourceSeatmapId },
            options,
        );
    }
}
