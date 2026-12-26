# Eventbrite.js

A TypeScript client for the [Eventbrite v3 API](https://www.eventbrite.com/platform/new/api) on Node.js 20.11 or later. The package includes ESM, CommonJS and declarations for both. It uses Node’s built-in Fetch and has no runtime dependencies.

```sh
pnpm add @bradleyhodges/eventbrite-js
```

## Read an event and its attendees

Create one server-side client per account. Supply the account’s private or OAuth token. Keep tokens out of browser bundles and logs.

```ts
import { createClient } from "@bradleyhodges/eventbrite-js";

const eventbrite = createClient({ token: process.env.EVENTBRITE_PRIVATE_TOKEN });

const { data, error, count, meta } = await eventbrite.attendees.list({
    event: "MY_EVENT_ID",
    limit: 50,
});

if (error) throw error;

const firstName = data[0]?.profile.first_name;
const totalMatching = count;
const moreAvailable = meta.hasMore;

const event = await eventbrite.event.get({
    event: "MY_EVENT_ID",
    expand: ["logo", "venue", "organizer"],
});

if (event.error) throw event.error;
const venueName = event.data.venue?.name;
```

`eventbrite.event` and `eventbrite.events` refer to the same service. Use camelCase for SDK methods and options such as `ticketClasses`, `maxPages` and `timeoutMs`. Eventbrite filters, payloads and returned fields retain their original names, including `changed_since`, `online_event`, `ticket_class_id` and `profile.first_name`. IDs are strings.

### Service results

Check `error` first. TypeScript then narrows the other fields. A successful write can have null data.

| Call | `data` | `count` | `meta` |
| --- | --- | --- | --- |
| `get`, `create`, `update` or an action | Native resource, acknowledgement or null for an empty success | null | null |
| `list` | One page of records, possibly empty | Total matches when supplied | Page position and totals |
| `iterate` | All collected records in order | Total matches when supplied | Last position and `pagesFetched` |
| Any failed service request | null | null | null |

On failure, `error` is an `EventbriteError`. Inspect `code` and, when available, `status`, `requestId`, `argumentErrors`, `retryAfterMs` and `attempts`. Provider descriptions and field messages may contain personal data. Avoid logging whole errors, request bodies, signed form data or attendee records.

Use `isEventbriteFailure(result)` to narrow a result, `unwrapEventbriteResult(result)` to return its data or throw, and `unwrapEventbritePageResult(result)` to keep a successful page intact. Invalid client configuration throws immediately. Raw requests, OAuth operations and async iterators also use exceptions.

## Working with collections

Choose a scope in the options object. Each route accepts its own filters.

| Service | Example scopes |
| --- | --- |
| `organizations` | `list()` for the current account or `list({ user })` |
| `members`, `roles`, `webhooks` | `list({ organization })` |
| `events` | `list({ organization })`, `list({ venue })`, `list({ series })` |
| `attendees` | `list({ event })`, `list({ organization })`, `list({ event, team })` |
| `orders` | `list({ event })`, `list({ organization })`, `list({ user })` |
| `ticketClasses` | `list({ event })` for inventory or `list({ event, forSale: true })` for buyers |
| `discounts` | `list({ organization, scope: "event", event_id })` |

The package also includes users, venues, categories, subcategories, formats, teams, ticket groups, buyer settings, capacity, inventory tiers, seat maps, registration questions, display settings, structured content, text overrides, media, balance, pricing and reports. Use the exported types and method JSDoc for each operation’s exact inputs.

### Read one page, collect pages or stream records

```ts
const selection = {
    event: "MY_EVENT_ID",
    changed_since: "2026-01-01T00:00:00Z",
    expand: ["order.event.venue"],
} as const;

const batch = await eventbrite.attendees.iterate({ ...selection, maxPages: 3 });
if (batch.error) throw batch.error;

const rowsRead = batch.data.length;
const pagesRead = batch.meta.pagesFetched;
const nextCursor = batch.meta.continuation;

// A separate export reads only as far as the consumer needs.
let checkedIn = 0;
for await (const attendee of eventbrite.attendees.stream(selection)) {
    if (attendee.checked_in) checkedIn++;
    if (checkedIn === 10) break;
}
```

- `list` makes one logical request. For 50 rows out of 123 matches, `data.length` is 50 and `count` and `meta.total` are 123. An absent total stays null. A known zero stays zero.
- `iterate` collects the full result unless bounded by `maxPages`. A later failure returns an error with no partial array. Use `stream` for large exports.
- `stream` yields one record at a time. `pages` yields complete pages for checkpointing. Both fetch on demand, stop on break and throw on failure. Already delivered records remain with the caller.
- Check `meta.hasMore` before resuming. Prefer `continuation: meta.continuation` when present. For numbered pages use `page: meta.page + 1` when the page is known. Pass only one position and keep the original filters. Fields such as `meta.pageCount` and `meta.limit` can be null.
- `limit` selects a supported page size. On ordinary fixed-size lists, 50 uses the provider default. Another size returns `UNSUPPORTED_PAGE_SIZE` before Fetch. Organisation events and discount search accept variable sizes through `page_size`. Cursor-only roles and unpaged seat maps do not take a size.
- For incremental attendee reads, supply `changed_since` with `last_item_seen`. Save a checkpoint only after processing the corresponding records.

### Expansions

Use a field name or readonly array on supported resources. A dotted path such as `order.event.venue` requests nested data in one call. V1 paths can be up to four levels deep. V2 uses a map keyed by object type on compatible endpoints.

```ts
const order = await eventbrite.orders.get({
    order: "ORDER_ID",
    expand: { order: ["event", "attendees"], event: ["venue", "organizer"] },
});
```

Expansions carry through every page. Relationships may be absent or null. An unsupported expansion fails visibly. The client never drops it and repeats the request.

## Create a draft

Put the resource fields in `input`. The service adds the required wire envelope. Publish separately with `events.publish({ event })` when ready.

```ts
const draft = await eventbrite.events.create({
    organization: "ORGANIZATION_ID",
    input: {
        name: { html: "First aid workshop" },
        start: { timezone: "Australia/Perth", utc: "2030-03-01T00:00:00Z" },
        end: { timezone: "Australia/Perth", utc: "2030-03-01T02:00:00Z" },
        currency: "AUD",
        online_event: true,
        listed: false,
    },
});

if (draft.error) throw draft.error;
const eventId = draft.data.id;
```

Use `events.update({ event: eventId, input: { listed: true } })` for a partial update. Numeric money values use the currency’s minor units. Keep explicit false, zero and null values when the field supports them.

## Accounts and OAuth

`createClient()` reads `EVENTBRITE_PRIVATE_TOKEN`. Explicitly passing a missing or blank token fails closed. A custom `baseUrl` requires an explicit token and a trusted HTTPS API root including the version. Local HTTP is supported on loopback for development.

For a connected account, call `createOAuth({ clientId, clientSecret })` on the server. With no arguments the defaults are `EVENTBRITE_API_KEY` and `EVENTBRITE_CLIENT_SECRET`. The secret is required for code exchange. Keep it on the server.

1. Call `oauth.authorize(redirectUri)`. Save the returned attempt in the initiating user’s session and redirect to `attempt.url`.
2. Retrieve and consume the saved attempt once. Pass the full callback URL and the saved attempt to `await oauth.complete(callbackUrl, attempt)` to check the redirect and state before exchanging the code.
3. Store the grant securely. Use `createClient({ token: grant.access_token })` for this account. A supplied `expires_in` is in seconds.

For images, `media.upload({ type: "image-event-logo", file })` accepts a Blob or File and handles the signed transfer separately from bearer authentication. Manual uploads use `prepareUpload` and `completeUpload`. Preserve every signed field exactly. Treat incoming webhook `api_url` values as untrusted and verify the account and resource before making any follow-up request.

## Custom requests and retries

```ts
const profile = await eventbrite.request<{ id: string; first_name?: string }>(
    "GET",
    "/users/me/",
    { timeoutMs: 5_000, signal: AbortSignal.timeout(12_000) },
);
```

Supply a relative path under the configured v3 root. Options include `params`, `body`, `expand`, `headers`, `signal`, `timeoutMs` and `responseType`. The generic describes unchecked JSON. This method returns the wire value directly and throws on failure. Select `"text"`, `"blob"`, `"arrayBuffer"` or `"raw"` for other response formats. In raw mode the caller owns the Response, sensitive headers and body consumption. The SDK refuses redirects, credential query parameters and authorization overrides.

The default timeout is 15 seconds per attempt. Set `retries` from 0 to 5 on the client. The default is two additional attempts for repeatable GET, HEAD and OPTIONS requests. Network failures, timeouts and HTTP 408, 429, 500, 502, 503 and 504 use exponential backoff with jitter from a 250 ms base. The client honours `Retry-After` and exhausted rate-limit resets. Delays over 10 seconds are returned to the caller. An abort signal cancels a pending delay or active request.

Writes, upload grants, file transfers and OAuth exchanges run once. After an uncertain write, check the current resource state before resubmitting. This matters especially for publication and refunds.

## Migration from the monorepo

This is a breaking release. Remove positional calls and the old default import.

| Previous use | Replacement |
| --- | --- |
| `import eventbrite from "@repo/eventbrite"` | `import { createClient } from "@bradleyhodges/eventbrite-js"` |
| `eventbrite({ token })` | `createClient({ token })` |
| `client.organizations.mine()` | `client.organizations.list()` |
| `client.attendees.listByEvent(id, { query })` | `client.attendees.list({ event: id, ...filters })` |
| `page.attendees` | Check `page.error`, then read `page.data` |
| `client.events.create(orgId, event)` | `client.events.create({ organization: orgId, input: event })` |
| `checkedIn`, `profile.firstName`, `grant.accessToken` | `checked_in`, `profile.first_name`, `grant.access_token` |
| Row-by-row `iterate` and page-by-page `paginate` | `service.stream(options)` and `service.pages(options)` |
| `client.request(path, { method, query })` | `client.request(method, path, { params: query })` |
| Global event search | Use an organisation, venue or series list. Global search has closed. |
| Account-wide webhook creation and listing | Supply `organization` to `webhooks.create` and `webhooks.list`. |

## Development and coverage

Use the pinned pnpm version, then run `pnpm install --frozen-lockfile` and `pnpm verify:sdk`. The checks cover Biome, strict types, offline transport and route tests, the package build and OpenAPI generation. `pnpm openapi` writes `build/openapi.json` outside the published files.

The contract fixtures cover 99 non-retired HTTP operations and 101 variants from the [API reference](https://www.eventbrite.com/platform/new/api) and [Blueprint](https://www.eventbrite.com/platform/new/docs/eventbrite-api-v3-public.apib). The extra variants share the inventory-tier POST route. These are local checks. Access depends on the connected account.

Individual default-question operations retain `/events/{event_id}/canned_questions/{question_id}/` and pricing uses `/pricing/fee_rates/`. These differ from the published paths and need live confirmation. The member response shape, default-question `include_all` requirement and restricted balance and refund behaviour also need confirmation with an authorised account. The SDK never probes alternate write paths.
