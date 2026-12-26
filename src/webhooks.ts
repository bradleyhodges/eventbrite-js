import { ResourceApi } from "./baseApi";
import { path } from "./request";
import type { ListOptions, Page, RequestOptions, Resource } from "./types";

export type WebhookAction =
    | "attendee.checked_in"
    | "attendee.checked_out"
    | "attendee.updated"
    | "event.created"
    | "event.published"
    | "event.updated"
    | "event.unpublished"
    | "order.placed"
    | "order.refunded"
    | "order.updated"
    | "organizer.updated"
    | "ticket_class.created"
    | "ticket_class.deleted"
    | "ticket_class.updated"
    | "venue.updated";

export interface WebhookInput {
    endpoint_url: string;
    actions?: readonly WebhookAction[] | string;
    event_id?: string;
}

export interface Webhook extends Resource {
    endpointUrl: string;
    actions: WebhookAction[];
    eventId?: string | null;
    userId?: string;
    created: string;
}

/**
 * The incoming JSON shape before validation. Treat `api_url` as untrusted. Verify
 * the intended resource and account before fetching its data.
 */
export interface WebhookNotification {
    api_url: string;
    config: {
        action: WebhookAction;
        user_id?: string;
        webhook_id?: string;
        endpoint_url?: string;
    };
}

/**
 * Serialise webhook actions for both registration routes.
 *
 * @param input - The callback details and optional action names.
 *
 * @returns A copy with action arrays joined by commas and existing strings
 *     preserved.
 */
const payload = (input: WebhookInput): WebhookInput => ({
    ...input,
    actions: Array.isArray(input.actions)
        ? input.actions.join(",")
        : input.actions,
});

export class WebhooksApi extends ResourceApi {
    /**
     * Inspect callbacks already registered for an organisation.
     *
     * @param organizationId - The organisation whose subscriptions to read.
     * @param options - Page selection, expansions and request controls.
     *
     * @returns One page of subscriptions and their action lists.
     */
    listByOrganization(
        organizationId: string,
        options?: ListOptions,
    ): Promise<Page<"webhooks", Webhook>> {
        return this.api.list(
            path`/organizations/${organizationId}/webhooks/`,
            "webhooks",
            options,
        );
    }

    /**
     * Register a callback for an organisation or a single event.
     *
     * @param organizationId - The organisation that will own the subscription.
     * @param webhook - The callback URL and actions. Supply `event_id` to
     *     restrict delivery to one event.
     * @param options - Expansions and request controls.
     *
     * @returns The subscription with the ID needed to remove it later.
     *
     * @example
     * const hook = await client.webhooks.create(organizationId, {
     *     endpoint_url: "https://example.com/webhooks/eventbrite",
     *     actions: ["attendee.updated", "order.placed"],
     *     event_id: eventId,
     * });
     */
    create(
        organizationId: string,
        webhook: WebhookInput,
        options?: RequestOptions,
    ): Promise<Webhook> {
        return this.api.post(
            path`/organizations/${organizationId}/webhooks/`,
            payload(webhook),
            options,
        );
    }

    /**
     * Stop deliveries for a registered callback.
     *
     * @param id - The webhook ID returned at registration.
     * @param options - Expansions and request controls.
     *
     * @returns The acknowledgement, including a deletion flag when supplied.
     */
    delete(
        id: string,
        options?: RequestOptions,
    ): Promise<{ deleted?: boolean }> {
        return this.api.remove(path`/webhooks/${id}/`, options);
    }

    /**
     * Read subscriptions from the original account-wide route.
     *
     * @param options - Page selection, expansions and request controls.
     *
     * @returns One page of legacy webhook registrations.
     *
     * @deprecated Use `listByOrganization` with the owning organisation's ID.
     */
    listLegacy(options?: ListOptions): Promise<Page<"webhooks", Webhook>> {
        return this.api.list("/webhooks/", "webhooks", options);
    }

    /**
     * Register a callback on the original account-wide route.
     *
     * @param webhook - The callback URL, actions and optional event ID.
     * @param options - Expansions and request controls.
     *
     * @returns The resulting legacy subscription.
     *
     * @deprecated Use `create` with the owning organisation's ID.
     */
    createLegacy(
        webhook: WebhookInput,
        options?: RequestOptions,
    ): Promise<Webhook> {
        return this.api.post("/webhooks/", payload(webhook), options);
    }
}
