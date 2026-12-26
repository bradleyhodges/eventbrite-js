import type {
    Attendee,
    AttendeeListOptions,
    Event,
    EventbriteAuth,
    EventbriteClient,
    EventbriteError,
    EventbritePage,
    EventInput,
    EventListOptions,
    Expand,
    ExpansionPath,
    OAuthToken,
    OrderListOptions,
    Venue,
} from "../src";

/** Compile both accepted and rejected inputs without suppressing compiler diagnostics. */
type Assert<T extends true> = T;
type Rejects<T, Invalid> = Invalid extends T ? false : true;

export type InvalidCalls = [
    Assert<Rejects<EventbriteAuth, Record<string, never>>>,
    Assert<Rejects<EventbriteAuth, { apiKey: string }>>,
    Assert<
        Rejects<EventbriteAuth, { privateToken: string; accessToken: string }>
    >,
    Assert<Rejects<AttendeeListOptions, { team: string }>>,
    Assert<
        Rejects<AttendeeListOptions, { event: string; organization: string }>
    >,
    Assert<Rejects<keyof EventbriteClient, "teams">>,
    Assert<Rejects<keyof EventbriteClient, "balance">>,
    Assert<Rejects<keyof Attendee, "team">>,
    Assert<Rejects<keyof AttendeeListOptions, "team">>,
    Assert<
        Rejects<
            Parameters<EventbriteClient["reports"]["sales"]>[0],
            { event_ids: string[] }
        >
    >,
    Assert<
        Rejects<
            Parameters<EventbriteClient["reports"]["attendees"]>[0],
            { event_ids: string[] }
        >
    >,
    Assert<
        Rejects<AttendeeListOptions, { event: string; last_item_seen: number }>
    >,
    Assert<
        Rejects<AttendeeListOptions, { organization: string; status: "unpaid" }>
    >,
    Assert<
        Rejects<
            AttendeeListOptions,
            { event: string; continuation: string; page: number }
        >
    >,
    Assert<Rejects<EventListOptions, { organization: string; venue: string }>>,
    Assert<Rejects<EventListOptions, { venue: string; name_filter: string }>>,
    Assert<Rejects<OrderListOptions, { user: string; event: string }>>,
    Assert<Rejects<OrderListOptions, { user: string; only_emails: string[] }>>,
    Assert<Rejects<Expand<"event">, ["venue", "not_a_field"]>>,
    Assert<Rejects<Expand<"event">, { discount: ["ticket_group"] }>>,
    Assert<Rejects<Expand<"attendee">, "order.event.venue.nonexistent">>,
    Assert<Rejects<Expand<"order">, "attendees.order.attendees.event.venue">>,
    Assert<Rejects<EventInput, { name: { html: string } }>>,
    Assert<Rejects<keyof EventInput, "onlineEvent">>,
    Assert<Rejects<keyof Attendee, "checkedIn">>,
    Assert<Rejects<keyof OAuthToken, "accessToken">>,
    Assert<Rejects<keyof EventbriteClient["events"], "search">>,
    Assert<Rejects<keyof EventbriteClient["attendees"], "listByEvent">>,
];

/** Exercise autocomplete, type narrowing, dynamic fields and iterator element types. */
export const consume = async (
    client: EventbriteClient,
    fields: ExpansionPath<"event">[],
): Promise<void> => {
    const { data, error, count, meta } = await client.attendees.list({
        event: "MY_EVENT_ID",
        limit: 50,
    });
    if (error) {
        const failure: [null, EventbriteError, null, null] = [
            data,
            error,
            count,
            meta,
        ];
        throw failure[1];
    }
    const attendees: Attendee[] = data;
    const total: number | null = meta.total;
    const first: string | undefined = attendees[0]?.profile.first_name;
    const details = await client.event.get({
        event: "MY_EVENT_ID",
        expand: ["logo", "venue", "organizer"],
    });
    if (details.error) throw details.error;
    const venue: Venue | null | undefined = details.data.venue;
    const selected = ["venue"] as const;
    const related = await client.events.get({ event: "1", expand: selected });
    const dynamic = await client.events.get({ event: "1", expand: fields });
    const possible: Venue | null | undefined = dynamic.data?.venue;
    const checkpoint: AsyncIterable<EventbritePage<Attendee>> =
        client.attendees.pages({ event: "1", expand: ["order.event.venue"] });
    const events: AsyncIterable<Event> = client.events.stream({
        organization: "1",
        maxPages: 3,
    });
    const text: string = await client.request("GET", "/users/me/", {
        responseType: "text",
    });
    const account = await client.request<{ id: string }>("GET", "/users/me/");
    await client.organizations.list();
    await client.orders.list({
        event: "1",
        expand: { order: ["event"], event: ["venue"] },
    });
    void [
        total,
        first,
        venue,
        related.data?.venue,
        possible,
        checkpoint,
        events,
        text,
        account.id,
    ];
};
