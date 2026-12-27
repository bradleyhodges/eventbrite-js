<div align="center">
<br /><br />
<img src="https://upload.wikimedia.org/wikipedia/commons/5/5d/Eventbrite_logo_2018.png?utm_source=commons.wikimedia.org&utm_campaign=index&utm_content=original" 
alt="eventbrite-js" height="50"/>  
<br /><br />

<h1>Eventbrite JS</h1>
<h3>A comprehensive TypeScript client for the <a href="https://www.eventbrite.com/platform/new/api">Eventbrite API v3</a> in Node.js projects.</h3>

<p align="center">
    <a href="https://docs.eventbrite.oss.bhodges.me"><img alt="Documentation site" src="https://img.shields.io/badge/eventbrite--js-docs-513384.svg" /></a> 
    <a href="https://github.com/bradleyhodges/eventbrite-js/tree/main"><img alt="SDK version" src="https://img.shields.io/github/package-json/v/bradleyhodges/eventbrite-js?filename=package.json&color=007f84" /></a> 
    <a href="https://github.com/bradleyhodges/eventbrite-js"><img src="https://img.shields.io/badge/github-repo-blue?logo=github" alt="GitHub repo" /></a> 
    <a href="https://github.com/bradleyhodges/eventbrite-js/blob/stable/LICENSE"><img src="https://img.shields.io/badge/license-MIT-lightgrey.svg" alt="License: MIT" /></a>
</p>

<p align="center"><b>eventbrite-js</b> is a high-performance REST-based API client for working with the Eventbrite API. It provides complete, first-class support for all of the API methods documented in the <a href="https://www.eventbrite.com/platform/new/api">Eventbrite API reference</a>.</p>

<p align="center">
  <a href="https://docs.eventbrite.oss.bhodges.me">📃 Documentation</a>
  • <a href="#-getting-started">🚀 Getting started</a>
  • <a href="https://github.com/bradleyhodges/eventbrite-js/issues">Issues</a>
  • <a href="https://github.com/bradleyhodges/eventbrite-js/pulls">Pull Requests</a>
</p>
</div>

<p align="center"><a href="https://www.buymeacoffee.com/bradleyhodges" target="_blank"><img src="https://github.com/bradleyhodges/eventbrite-js/raw/refs/heads/main/docs/src/app/assets/img/buy_me_a_coffee@white.webp" alt="Buy Me A Coffee" style="height: auto !important;width: auto !important;" ></a></p>

## 👏 Key Features

- Fully typed TypeScript API with zero runtime dependencies.
- ESM and CommonJS exports, and declarations for both, so it runs anywhere Node does.
- Service methods return `{ data, error }` results for straightforward script ergonomics.
- Fetch-native HTTP client with timeouts, typed errors, and safe JSON handling.
- Built-in exponential backoff retries for idempotent requests.
- Auto-pagination helpers and streaming iterators for paginated endpoints.

## 🚀 Getting started

### 📦 Installation

Prerequisites for installation:
- [Node.js](https://nodejs.org/en/download/) (v20 or higher)
- [pnpm](https://pnpm.io/installation) or your preferred compatible package manager

Installation is super straightforward. Simply install the package from npmjs:

```bash
pnpm add @bradleyhodges/eventbrite-js
```

Full documentation is available here: https://docs.eventbrite.oss.bhodges.me

### ⚡ Usage

```ts
import { createClient } from "@bradleyhodges/eventbrite-js";

// Initialise the Eventbrite SDK with your Eventbrite Private Token (https://www.eventbrite.com/account-settings/apps)
const eventbrite = createClient({ token: process.env.EVENTBRITE_PRIVATE_TOKEN });

```

Once initialised, you can use the client to query the Eventbrite API:

```ts
// List the attendees registered for your event
const { data, error } = await eventbrite.attendees.list({
    event: "MY_EVENT_ID",
    limit: 50,
});

if (error) {
    throw error;
}

// Retrieve an Eventbrite event and expand properties in a single request
const { data: event } = await eventbrite.event.get({
    event: "MY_EVENT_ID",
    expand: ["logo", "venue", "organizer"],
});
```

## ❌ Errors

The `error` object will always contain any errors returned by the Eventbrite API. TypeScript then narrows the other fields. 

A successful write can have null data, so don't rely purely on the `data` object for establishing success.

On failure, `error` is an `EventbriteError`. Inspect `code` and, when available, `status`, `requestId`, `argumentErrors`, `retryAfterMs` and `attempts`. Provider descriptions and field messages may contain personal data. Avoid logging whole errors, request bodies, signed form data or attendee records.

```ts
import { EventbriteError } from "@ambulancewa/linxio-js";

const { error } = await eventbrite.event.create({});

if (error instanceof LinxioApiError) {
    console.error(error.status, error.path, error.body);
}
```

The SDK also exposes some helper methods to make it easier to work with errors. `isEventbriteFailure(result)` can be used to narrow/qualify an error, and `unwrapEventbriteResult(result)` to return its data or throw. `unwrapEventbritePageResult(result)` keeps a successful page intact while unwrapping the error. Raw requests, OAuth operations and async iterators also use exceptions.

```ts
import { unwrapEventbriteResult } from "@bradleyhodges/eventbrite-js";

const { data, error } = await eventbrite.event.get({
    event: "SOME_INVALID_EVENT_ID",
});

if (error && typeof error === "EventbriteError") {
    // This is an error from Eventbrite. It can be unwrapped using the SDK-provided helper
    throw unwrapEventbriteResult(error);

    // ...
}
```

## ⚙️ Advanced requests and retries

Use the published services for normal workflows. For tenant-specific endpoints or advanced requests, `eventbrite.request()` keeps the same auth, retry, timeout, and token-refresh behavior.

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
