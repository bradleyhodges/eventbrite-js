<div align="center">
<br /><br />
<img src="https://upload.wikimedia.org/wikipedia/commons/5/5d/Eventbrite_logo_2018.png?utm_source=commons.wikimedia.org&utm_campaign=index&utm_content=original" 
alt="eventbrite-js" height="50"/>  
<br /><br />

<h1>Eventbrite JS</h1>
<h3>A comprehensive TypeScript SDK for working with the <a href="https://www.eventbrite.com/platform/new/api">Eventbrite API v3</a> in Node.js projects</h3>

<p align="center">
    <a href="https://docs.eventbrite.oss.bhodges.me"><img alt="Documentation site" src="https://img.shields.io/badge/eventbrite--js-docs-513384.svg" /></a> 
    <a href="https://github.com/bradleyhodges/eventbrite-js/tree/main/api"><img alt="API version" src="https://img.shields.io/github/package-json/v/bradleyhodges/eventbrite-js?filename=api%2Fpackage.json&color=007f84" /></a> 
    <a href="https://github.com/bradleyhodges/eventbrite-js"><img src="https://img.shields.io/badge/github-repo-blue?logo=github" alt="GitHub repo" /></a> 
    <a href="https://github.com/bradleyhodges/eventbrite-js/blob/stable/LICENSE"><img src="https://img.shields.io/badge/license-MIT-lightgrey.svg" alt="License: MIT" /></a>
</p>

<p align="center"><b>eventbrite-js</b> is a high-performance REST-based API client for working with the Eventbrite API. It provides complete, first-class support for all of the API methods documented in the [Eventbrite API reference](https://www.eventbrite.com/platform/new/api).</p>

<p align="center">
  <a href="https://docs.fuelwatch.oss.bhodges.me">📃 Documentation</a>
  • <a href="#-getting-started">🚀 Getting started</a>
  • <a href="https://github.com/bradleyhodges/fuelwatch-api/issues">Issues</a>
  • <a href="https://github.com/bradleyhodges/fuelwatch-api/pulls">Pull Requests</a>
</p>
</div>

<p align="center"><a href="https://www.buymeacoffee.com/bradleyhodges" target="_blank"><img src="https://www.buymeacoffee.com/assets/img/custom_images/white_img.png" alt="Buy Me A Coffee" style="height: auto !important;width: auto !important;" ></a></p>


## 👏 Key Features

- Fully typed TypeScript API.
- Service methods return `{ data, error }` results for straightforward script ergonomics.

## 🚀 Getting started

Install the package:

```bash
pnpm add @bradleyhodges/eventbrite-js
```

```ts
import eventbrite from "@repo/eventbrite";

const client = eventbrite();
const account = await client.users.me();
const { organizations } = await client.organizations.mine();
```

The operation examples use this `client` and synthetic values. Replace example IDs
and payloads with your own. Calls that create, update, cancel, delete or refund
take effect on the selected account. For a connected account, create a separate
client with `eventbrite({ token: grant.accessToken })`.

## Choose credentials

Eventbrite's [authentication guide](https://www.eventbrite.com/platform/docs/authentication#authenticate-api-requests)
distinguishes the app's API key (OAuth client ID) from the private token (bearer
credential). The SDK sends the bearer in the authorization header.

| Operation | Required when using environment defaults |
| --- | --- |
| Read server configuration with `keys()` | `EVENTBRITE_API_KEY` |
| Call the API as the owner with `eventbrite()` | `EVENTBRITE_API_KEY` and `EVENTBRITE_PRIVATE_TOKEN` |
| Start an authorization with `createOAuth()` | `EVENTBRITE_API_KEY` |
| Exchange a code with `createOAuth()` | `EVENTBRITE_API_KEY` and `EVENTBRITE_CLIENT_SECRET` |
| Call the API with `eventbrite({ token })` | None. Supply the account's bearer token directly. |
| Start OAuth with `createOAuth({ clientId })` | None. Supply `clientSecret` explicitly on the server for code exchange. |

Only [keys.ts](./keys.ts) reads environment variables. Imports are safe without
configuration. `NEXT_PUBLIC_EVENTBRITE_PUBLIC_TOKEN` is optional and never used for
private API calls. Keep owner tokens, app secrets and stored user tokens on the server.
An explicitly missing or blank `token` fails closed even when owner credentials exist.

## Read events and attendees

```ts
import eventbrite, { iterate } from "@repo/eventbrite";

const client = eventbrite();
const user = await client.users.me();

for await (const organization of iterate("organizations", (query) =>
    client.organizations.mine({ query }),
)) {
    const events = iterate("events", (page) =>
        client.events.listByOrganization(organization.id, {
            query: { ...page, time_filter: "current_future", order_by: "start_asc" },
            expand: ["venue", "organizer"],
        }),
    );

    for await (const event of events) {
        const attendees = iterate("attendees", (page) =>
            client.attendees.listByEvent(event.id, {
                query: { ...page, status: "attending" },
                expand: ["order"],
            }),
        );

        for await (const attendee of attendees) {
            // Persist only the fields needed by the consuming application
            await saveAttendance(user.id, event.id, attendee.id, attendee.checkedIn);
        }
    }
}
```

`saveAttendance` represents application code. For incremental imports use
`changed_since` and, where supported, `last_item_seen`. Upsert by account and
resource ID. Eventbrite can return stale reads shortly after a write. Use the
mutation response and allow overlap between sync windows.

Named methods take Eventbrite's documented snake_case filters and input objects.
The SDK adds the endpoint's JSON envelope. Responses use camelCase recursively,
including inside arrays. IDs stay strings, dates stay in their original time zones,
and `Money.value` is in minor currency units. Expanded properties are optional.
Only request expansions you use. A v2 expansion map such as
`expand: { order: ["event"], event: ["venue"] }` targets specific resource types.

Use a list method directly for a single page. `paginate` yields whole pages.
`iterate` yields rows in provider order. Both load on demand, prefer continuation
tokens and fall back to page numbers. Pass an initial `continuation` or `page` and
an optional `maxPages` as the last argument. Set `page_size` only where supported.
For example, user orders reject a custom page size.

```ts
import { paginate } from "@repo/eventbrite";

const pages = paginate(
    (query) => client.orders.listByUser("me", { query }),
    { maxPages: 5 },
);
for await (const page of pages) {
    await saveOrders(page.orders, page.pagination?.continuation);
}
```

## Connect another account

Use the [server-side authorization code flow](https://www.eventbrite.com/platform/docs/app-oauth-flow)
for a server application. Configure an exact redirect URI on the Eventbrite app.
Use a short-lived, single-use authorization record bound to the signed-in user.
The following examples leave session storage and token encryption to the application.

```ts
import { createOAuth } from "@repo/eventbrite";

const oauth = createOAuth();
const flow = oauth.authorize("https://app.example.com/eventbrite/callback");
await session.saveAuthorization(flow);
return Response.redirect(flow.url);
```

In the callback handler, consume the saved record before exchanging the code.
Never construct the expected state or redirect URI from callback input.

```ts
import eventbrite, { createOAuth } from "@repo/eventbrite";

const flow = await session.takeAuthorization();
const grant = await createOAuth().complete(request.url, flow);
const connected = eventbrite({ token: grant.accessToken });
const owner = await connected.users.me();
await connections.saveEncrypted(session.userId, owner.id, grant.accessToken);
```

`complete` checks the callback destination, state, denial and grant type.
`exchangeCode(code, redirectUri)` is for servers that already verified the callback.
Eventbrite documents reauthorization when a grant becomes invalid. Reconnect the
affected account and never fall back to the developer's private token.

For Eventbrite's client-side token flow use `createOAuth({ clientId })` from
`@repo/eventbrite/oauth` and call `authorize(redirectUri, "token")`. Keep the flow
in the initiating browser session. Pass the full callback URL, including the hash,
to `complete`. The SDK accepts a query or fragment token. Remove the grant from
the address bar immediately and keep the callback free of logging and third-party
scripts. A client secret is never needed in this flow.

## Writes and extensions

```ts
const draft = await client.events.create(organizationId, {
    name: { html: "Community workshop" },
    currency: "AUD",
    start: { timezone: "Australia/Perth", utc: "2027-03-01T01:00:00Z" },
    end: { timezone: "Australia/Perth", utc: "2027-03-01T03:00:00Z" },
    listed: false,
});
await client.ticketClasses.create(draft.id, {
    name: "General admission",
    quantity_total: 50,
    free: true,
});
```

`client.media.upload(type, blob, { filename })` prepares the upload, sends a
signed multipart form to `https://www.eventbrite.com` without the bearer, and
completes the upload. Use `prepareUpload` and `completeUpload` separately for
other trusted transfer arrangements.

For additional v3 endpoints use `client.request<T>("/resource/", options)`. It
accepts a relative path and returns the original wire format. Supply `method` and
a serialized `body` for writes. The caller is responsible for checking the
generic result. Never forward an untrusted webhook URL to an authenticated client.
Read the expected resource through the appropriate method after checking the
notification and the account's permissions.

## API groups

| Group | Operations |
| --- | --- |
| `users`, `organizations` | Current or specified user, memberships, roles and organizations |
| `events` | Retrieve, create, update, copy, publish, unpublish, cancel, delete, description, series, schedules and listing by organization, venue or series |
| `attendees`, `teams` | Individual attendees, lists by event, organization or team, team creation, password check and search |
| `orders`, `balance`, `reports` | Orders by user, event or organization, refund policy, full refund, remaining balance, sales and attendee reports |
| `ticketClasses`, `ticketGroups`, `ticketBuyerSettings` | Inventory for sale, ticket and group changes, class assignment and checkout settings |
| `capacity`, `inventoryTiers`, `seatMaps` | Holds, capacity, single and bulk tier changes, seat map listing and creation |
| `discounts`, `pricing` | Discount search and management, fee rates and item pricing |
| `venues`, `categories`, `formats` | Venue management, categories, subcategories and formats |
| `questions`, `defaultQuestions` | Custom and canned registration questions |
| `structuredContent`, `textOverrides`, `displaySettings`, `media` | Published and working content, versioned edits, localization, display and images |
| `webhooks` | Create, list and delete subscriptions |

Access depends on the token owner's permissions and Eventbrite product access.
The reference still lists the retired `events.search` and legacy webhook routes.
Use organization-scoped listing and webhook methods. Individual canned questions
use the live plural `/events/` route and pricing uses `/pricing/fee_rates/` with
a trailing slash.

## Failures and cancellation

- `EventbriteError` exposes `code`, optional HTTP `status`, `description`,
  `argumentErrors`, `requestId` and `retryAfterMs`. Use codes for control flow.
  Treat descriptions and argument details as sensitive developer diagnostics.
  Never log raw response headers. Rate-limit headers can include credentials.
- Requests have a 15-second deadline per attempt. Configure `timeoutMs` and
  `retries` per client. GET defaults to two additional attempts for transient
  network failures, timeouts, 408, 429, 500, 502, 503 and 504. Backoff has jitter.
  Delays over ten seconds surface immediately so the caller can reschedule.
- Writes, uploads and token exchanges are never automatically replayed. Check
  provider state before manually repeating a timed-out mutation, especially a refund.
- Pass `signal` in method options to cancel reads, uploads and retry waits.
  Cancellation propagates the abort reason. Set switch headers through `headers`.
  Use a custom `fetch` or `baseUrl` only with trusted infrastructure.

## Development

### Browse the reference

Run `pnpm --filter @repo/eventbrite run docs` from the repository root, then open
[Scalar on your computer](http://127.0.0.1:4783). To use another port, append
the port number to the command. Restart after changing the SDK. The preview
builds the reference before listening on loopback. It needs no credentials,
loads Scalar locally and disables live requests.

Search for a method such as `attendees.listByEvent` or an HTTP path. The SDK
sample uses TypeScript arguments. The request and response panels describe
Eventbrite's wire format. Download the specification from the reference or
open [the local JSON file](http://127.0.0.1:4783/openapi.json).

| Command from the workspace root | Output in `packages/eventbrite` |
| --- | --- |
| `pnpm --filter @repo/eventbrite run openapi` | Validated OpenAPI 3.1 document at `dist/docs/openapi.json` |
| `pnpm --filter @repo/eventbrite run build` | Static Scalar site, specification and licence notices in `dist/docs/` |
| `pnpm --filter @repo/eventbrite run test` | Offline SDK, documentation coverage and specification checks |

Serve the generated folder over HTTP. Generated files stay out of Git.
The SDK runtime imports none of the documentation tools.

### Keep operations in sync

When adding a resource method, document its parameters and return value and
add a synthetic request to [the route examples](./docs/examples.ts). Keep
example IDs distinct and include the expected HTTP body. Tests send each
example through an injected transport. The generator resolves the public
signatures, response fields and mutation envelopes with the TypeScript
compiler and checks method coverage and parameter order. The compiler alias
provides the JavaScript checker API for documentation while the workspace
compiler still runs the package typecheck.

Keep the raw request helper and composed upload workflow in this guide.
Model the underlying media requests separately. The inventory collection
shares one POST operation across single creation, bulk creation and bulk
updates. The generator groups the three alternatives under one path and verb.

Run `pnpm --filter @repo/eventbrite typecheck` and `pnpm --filter @repo/eventbrite test`.
The tests run offline with synthetic accounts and injected responses. The route
suite covers every operation listed in the public
[API Blueprint](https://www.eventbrite.com/platform/new/docs/eventbrite-api-v3-public.apib).
