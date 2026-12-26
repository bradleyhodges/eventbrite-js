import { CollectionService, filters, type ListEndpoint } from "./baseApi";
import type { Controls } from "./expansions";
import type { PageOptions } from "./pagination";
import { path } from "./request";
import { type EventbriteResult, toResult } from "./result";
import type { Resource } from "./types";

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
    endpoint_url: string;
    actions: WebhookAction[];
    event_id?: string | null;
    user_id?: string;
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

export type WebhookListOptions = PageOptions & { organization: string };

/** Manage subscriptions without following URLs in incoming notifications. */
export class WebhooksApi extends CollectionService<
    Webhook,
    WebhookListOptions
> {
    /** Scope subscription reads to the organisation that owns them. */
    protected endpoint(options: WebhookListOptions): ListEndpoint {
        return {
            path: path`/organizations/${options.organization}/webhooks/`,
            key: "webhooks",
            params: filters(options, ["organization"]),
        };
    }

    /**
     * Register a callback for an organisation or a single event.
     *
     * @param options - Owning organisation and callback details. Supply
     *     `input.event_id` to restrict deliveries to one event.
     *
     * @returns The subscription with the ID needed to remove it later.
     *
     * @example
     * const hook = await client.webhooks.create({
     *     organization,
     *     input: {
     *         endpoint_url: "https://example.org/webhooks/eventbrite",
     *         actions: ["attendee.updated", "order.placed"],
     *     },
     * });
     */
    create(
        options: Controls & { organization: string; input: WebhookInput },
    ): Promise<EventbriteResult<Webhook>> {
        return toResult(() => {
            // Registration accepts a comma-separated string, while responses carry an array
            const { actions, endpoint_url, event_id } = options.input;
            if (!endpoint_url?.trim())
                throw new TypeError("Expected a webhook endpoint.");
            return this.api.post<Webhook>(
                path`/organizations/${options.organization}/webhooks/`,
                {
                    endpoint_url,
                    actions: Array.isArray(actions)
                        ? actions.join(",")
                        : actions,
                    event_id,
                },
                options,
            );
        });
    }

    /**
     * Stop deliveries for a registered callback.
     *
     * @param options - The webhook ID returned at registration and request controls.
     *
     * @returns The acknowledgement, including a deletion flag when supplied.
     */
    delete(
        options: Controls & { webhook: string },
    ): Promise<EventbriteResult<{ deleted?: boolean }>> {
        return toResult(() =>
            this.api.remove<{ deleted?: boolean }>(
                path`/webhooks/${options.webhook}/`,
                options,
            ),
        );
    }
}
