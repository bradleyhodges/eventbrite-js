"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.ts
var index_exports = {};
__export(index_exports, {
  EventbriteError: () => EventbriteError,
  createClient: () => createClient,
  createOAuth: () => createOAuth,
  isEventbriteFailure: () => isEventbriteFailure,
  keys: () => keys,
  unwrapEventbritePageResult: () => unwrapEventbritePageResult,
  unwrapEventbriteResult: () => unwrapEventbriteResult
});
module.exports = __toCommonJS(index_exports);

// src/errors.ts
var RFC850_DATE = /^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), (\d{2})-([A-Z][a-z]{2})-(\d{2}) (\d{2}:\d{2}:\d{2}) GMT$/;
var ASCTIME_DATE = /^([A-Z][a-z]{2}) ([A-Z][a-z]{2}) ([ \d]\d) (\d{2}:\d{2}:\d{2}) (\d{4})$/;
var EventbriteError = class extends Error {
  name = "EventbriteError";
  status;
  code;
  description;
  argumentErrors;
  retryAfterMs;
  requestId;
  /** Attempts sent by the transport, including the first request. */
  attempts;
  /**
   * Build a stable error message from a provider or SDK code.
   *
   * @param code - The identifier used to classify the failure.
   * @param details - Optional redacted diagnostics and retry timing.
   */
  constructor(code, details = {}) {
    super(`Eventbrite request failed (${code}).`);
    this.code = code;
    this.status = details.status;
    this.description = details.description;
    this.argumentErrors = details.argumentErrors;
    this.retryAfterMs = details.retryAfterMs;
    this.requestId = details.requestId;
    this.attempts = details.attempts;
  }
};
var toEventbriteError = (error) => {
  if (error instanceof EventbriteError) return error;
  if (error instanceof Error && error.name === "AbortError")
    return new EventbriteError("ABORTED");
  if (error instanceof TypeError || error instanceof RangeError)
    return new EventbriteError("VALIDATION_ERROR");
  return new EventbriteError("UNKNOWN_ERROR");
};
var isRecord = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
var responseError = (response, data, credentials, attempts, now) => {
  const body = isRecord(data) ? data : {};
  const redact = createRedactor(credentials);
  const code = typeof body.error === "string" && /^[\w.-]{1,100}$/.test(body.error) ? redact(body.error) : "HTTP_ERROR";
  const requestId = response.headers.get("x-request-id");
  const retryAfterMs = parseRetryAfter(response.headers.get("retry-after"), now) ?? (response.status === 429 ? resetDelay(response.headers.get("x-rate-limit")) : void 0);
  return new EventbriteError(code, {
    attempts,
    status: response.status,
    description: typeof body.error_description === "string" ? redact(body.error_description) : void 0,
    argumentErrors: readArgumentErrors(body.error_detail, redact),
    requestId: requestId ? redact(requestId) : void 0,
    retryAfterMs
  });
};
var createRedactor = (credentials) => {
  const variants = /* @__PURE__ */ new Set();
  for (const credential of credentials) {
    if (!credential) continue;
    const form = new URLSearchParams({ "": credential });
    variants.add(credential);
    variants.add(form.toString().slice(1));
    const value = form.get("") ?? credential;
    const encoded = encodeURIComponent(value);
    variants.add(value);
    variants.add(encoded);
    variants.add(encoded.replaceAll("%20", "+"));
  }
  const secrets = [...variants].sort(
    (a, b) => b.length - a.length
  );
  return (value) => {
    let result = value;
    for (const secret of secrets)
      result = result.replaceAll(secret, "[redacted]");
    return result;
  };
};
var readArgumentErrors = (detail, redact) => {
  if (!isRecord(detail) || !isRecord(detail.ARGUMENTS_ERROR))
    return void 0;
  const entries = [];
  for (const [field, messages] of Object.entries(detail.ARGUMENTS_ERROR)) {
    const errors = [];
    entries.push([redact(field), errors]);
    if (!Array.isArray(messages)) continue;
    for (const message of messages)
      if (typeof message === "string") errors.push(redact(message));
  }
  return Object.fromEntries(entries);
};
var resetDelay = (header) => {
  if (!header) return void 0;
  let delay;
  for (const [, used, limit, seconds] of header.matchAll(
    /(\d+)\/(\d+)\s+reset=(\d+)s/g
  )) {
    if (Number(used) >= Number(limit))
      delay = Math.max(delay ?? 0, Number(seconds) * 1e3);
  }
  return delay;
};
var parseRetryAfter = (header, now) => {
  if (!header) return void 0;
  if (/^\d+$/.test(header)) return Number(header) * 1e3;
  const canonical = normaliseHttpDate(header, now);
  const deadline = new Date(canonical);
  if (!Number.isFinite(deadline.getTime()) || deadline.toUTCString() !== canonical)
    return void 0;
  return Math.max(0, deadline.getTime() - now);
};
var normaliseHttpDate = (header, now) => {
  if (header[3] === ",") return header;
  const legacy = RFC850_DATE.exec(header);
  if (legacy) {
    const [, weekday2, day2, month2, shortYear, time2] = legacy;
    const latest = new Date(now).getUTCFullYear() + 50;
    const year2 = latest - (latest - Number(shortYear)) % 100;
    return `${weekday2?.slice(0, 3)}, ${day2} ${month2} ${year2} ${time2} GMT`;
  }
  const local = ASCTIME_DATE.exec(header);
  if (!local) return header;
  const [, weekday, month, day, time, year] = local;
  return `${weekday}, ${day?.replace(" ", "0")} ${month} ${year} ${time} GMT`;
};

// src/expansions.ts
var MAX_EXPANSION_DEPTH = 4;
var fields = {
  event: [
    "logo",
    "venue",
    "organizer",
    "format",
    "category",
    "subcategory",
    "bookmark_info",
    "refund_policy",
    "ticket_availability",
    "external_ticketing",
    "music_properties",
    "publish_settings",
    "basic_inventory_info",
    "event_sales_status",
    "checkout_settings",
    "listing_properties",
    "has_digital_content"
  ],
  attendee: [
    "event",
    "order",
    "promotional_code",
    "assigned_number",
    "answers",
    "survey",
    "survey_responses",
    "assigned_unit",
    "contact_list_preferences"
  ],
  order: [
    "event",
    "attendees",
    "merchandise",
    "concierge",
    "refund_requests",
    "survey",
    "survey_responses",
    "answers",
    "ticket_buyer_settings",
    "contact_list_preferences"
  ],
  ticket_class: ["event", "image"],
  discount: ["event", "ticket_group", "reserved_seating"],
  inventory_tier: ["image"],
  seatmap: ["event", "venue", "basic_inventory_info"]
};
var links = {
  event: {},
  order: { event: "event", attendees: "attendee" },
  attendee: { event: "event", order: "order" },
  ticket_class: { event: "event" },
  discount: { event: "event" },
  seatmap: { event: "event" },
  inventory_tier: {}
};
var related = {
  event: ["event"],
  ticket_class: ["ticket_class", "event"],
  attendee: ["attendee", "order", "event"],
  order: ["order", "attendee", "event"],
  discount: ["discount", "event"],
  seatmap: ["seatmap", "event"],
  inventory_tier: ["inventory_tier"]
};
var validateExpand = (resource2, expand) => {
  if (expand === void 0) return;
  if (!resource2 || !expand) throw new EventbriteError("INVALID_EXPANSION");
  if (typeof expand === "string" || Array.isArray(expand)) {
    validateFields(resource2, expand, MAX_EXPANSION_DEPTH);
    return;
  }
  const groups = Object.entries(expand);
  if (!groups.length) throw new EventbriteError("INVALID_EXPANSION");
  for (const [name, values] of groups) {
    const target = related[resource2].find(
      (candidate) => candidate === name
    );
    if (!target) throw new EventbriteError("INVALID_EXPANSION");
    validateFields(target, values, 1);
  }
};
var validateFields = (resource2, values, maxDepth) => {
  const selections = typeof values === "string" ? [values] : values;
  if (!Array.isArray(selections) || !selections.length)
    throw new EventbriteError("INVALID_EXPANSION");
  for (const selection of selections) {
    if (typeof selection !== "string")
      throw new EventbriteError("INVALID_EXPANSION");
    const path2 = selection.split(".");
    if (path2.length > maxDepth)
      throw new EventbriteError("INVALID_EXPANSION");
    let current = resource2;
    for (const part of path2) {
      if (!current) throw new EventbriteError("INVALID_EXPANSION");
      const allowed = fields[current];
      if (!allowed.includes(part))
        throw new EventbriteError("INVALID_EXPANSION");
      const next = links[current];
      current = next[part];
    }
  }
};

// src/result.ts
var failure = (error) => ({
  data: null,
  error: toEventbriteError(error),
  count: null,
  meta: null
});
var toResult = async (operation) => {
  try {
    return {
      data: await operation(),
      error: null,
      count: null,
      meta: null
    };
  } catch (error) {
    return failure(error);
  }
};
var isEventbriteFailure = (result) => result.error !== null;
var unwrapEventbriteResult = (result) => {
  if (result.error) throw result.error;
  return result.data;
};
var unwrapEventbritePageResult = (result) => {
  if (result.error) throw result.error;
  return result;
};

// src/pagination.ts
var pageQuery = (options, size = 50) => {
  const { page, continuation, limit } = options;
  if (page !== void 0 && (continuation !== void 0 || size === "cursor" || size === "unpaged" || !positive(page)))
    throw new EventbriteError("INVALID_PAGINATION");
  if (continuation !== void 0 && (size === "unpaged" || typeof continuation !== "string" || !continuation.trim()))
    throw new EventbriteError("INVALID_PAGINATION");
  if (limit !== void 0 && (!positive(limit) || size !== "variable" && limit !== size))
    throw new EventbriteError("UNSUPPORTED_PAGE_SIZE");
  return {
    page,
    continuation,
    page_size: size === "variable" ? limit : void 0
  };
};
var positive = (n) => Number.isSafeInteger(n) && n > 0;
var integer = (value, min) => {
  if (value == null) return null;
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < min)
    throw new EventbriteError("INVALID_PAGINATION");
  return value;
};
var parsePage = (result, key, position, size) => {
  if (!isRecord(result)) throw new EventbriteError("INVALID_RESPONSE");
  const rows = result[key];
  if (!Array.isArray(rows) || !rows.every(isRecord))
    throw new EventbriteError("INVALID_RESPONSE");
  const source = "pagination" in result ? result.pagination : result;
  if (!isRecord(source)) throw new EventbriteError("INVALID_PAGINATION");
  const count = integer(source.object_count, 0);
  const pageCount = integer(source.page_count, 0);
  const expectedPage = position.continuation === void 0 ? position.page ?? 1 : null;
  const page = integer(source.page_number, 1) ?? (pageCount !== null ? expectedPage : null);
  if (size !== "cursor" && size !== "unpaged" && page !== null && expectedPage !== null && page !== expectedPage)
    throw new EventbriteError("INVALID_PAGINATION");
  const limit = integer(source.page_size, 1);
  const token = source.continuation ?? null;
  const more = source.has_more_items ?? void 0;
  if (token !== null && (typeof token !== "string" || !token.trim()) || more !== void 0 && typeof more !== "boolean")
    throw new EventbriteError("INVALID_PAGINATION");
  const numbered = page !== null && pageCount !== null ? page < pageCount : null;
  const hasMore = more ?? (token ? true : numbered);
  if (hasMore && (size === "unpaged" || !token && (size === "cursor" || page === null) || token === position.continuation))
    throw new EventbriteError("INVALID_PAGINATION");
  const meta = {
    page,
    limit,
    total: count,
    pageCount,
    hasMore,
    continuation: hasMore ? token : null
  };
  if (typeof result.locale === "string") meta.locale = result.locale;
  return { data: rows, count, error: null, meta };
};
var checkSignal = (signal) => {
  if (signal?.aborted) throw new EventbriteError("ABORTED");
};
async function* paginate(load, options = {}) {
  const { maxPages, signal } = options;
  if (maxPages !== void 0 && !positive(maxPages))
    throw new EventbriteError("INVALID_PAGINATION");
  const seen = /* @__PURE__ */ new Set();
  let lastNumber = 0;
  if (options.continuation) seen.add(options.continuation);
  let position = options;
  for (let n = 1; ; n++) {
    checkSignal(signal);
    const page = await load(position);
    checkSignal(signal);
    const { meta } = page;
    if (meta.continuation && seen.has(meta.continuation))
      throw new EventbriteError("INVALID_PAGINATION");
    if (meta.page !== null) {
      if (meta.page <= lastNumber)
        throw new EventbriteError("INVALID_PAGINATION");
      lastNumber = meta.page;
    }
    yield page;
    if (!meta.hasMore || n === maxPages) return;
    if (meta.continuation) {
      seen.add(meta.continuation);
      position = { continuation: meta.continuation };
    } else {
      position = { page: lastNumber + 1 };
    }
  }
}
async function* streamPages(pages, signal) {
  for await (const page of pages) {
    for (const row of page.data) {
      checkSignal(signal);
      yield row;
    }
  }
}
var collectPages = async (pages) => {
  const data = [];
  let pagesFetched = 0;
  let last;
  let count = null;
  try {
    for await (const page of pages) {
      for (const row of page.data) data.push(row);
      pagesFetched++;
      last = page.meta;
      count = page.count ?? count;
    }
    if (!last) throw new EventbriteError("INVALID_PAGINATION");
    return {
      data,
      count,
      error: null,
      meta: { ...last, total: count, pagesFetched }
    };
  } catch (error) {
    return failure(error);
  }
};

// src/baseApi.ts
var controls = /* @__PURE__ */ new Set([
  "headers",
  "signal",
  "timeoutMs",
  "expand",
  "page",
  "continuation",
  "limit",
  "maxPages"
]);
var filters = (options, scope, allowed = []) => {
  const params = {};
  for (const [key, value] of Object.entries(options)) {
    if (value === void 0 || controls.has(key) || scope.includes(key))
      continue;
    if (!allowed.includes(key)) throw new EventbriteError("INVALID_FILTER");
    params[key] = value;
  }
  return params;
};
var controlsFor = ({ headers, signal, timeoutMs, expand }, kind) => {
  validateExpand(kind, expand);
  return { headers, signal, timeoutMs, expand };
};
var resource = (value) => {
  if (!isRecord(value)) throw new EventbriteError("INVALID_RESPONSE");
  return value;
};
var BaseApi = class {
  #request;
  constructor(request) {
    this.#request = request;
  }
  async get(route, options = {}, params, kind) {
    return resource(
      await this.#request("GET", route, {
        ...controlsFor(options, kind),
        params
      })
    );
  }
  async post(route, body, options = {}, kind) {
    return resource(
      await this.#request("POST", route, {
        ...controlsFor(options, kind),
        body
      })
    );
  }
  /** Refunds and ticket group replacements can succeed without a response body. */
  async submit(route, body, options = {}) {
    await this.#request("POST", route, { ...controlsFor(options), body });
    return null;
  }
  async remove(route, options = {}) {
    return resource(
      await this.#request("DELETE", route, controlsFor(options))
    );
  }
  /** Parse the native collection directly. Only the public method converts failures to results. */
  async list(endpoint, options) {
    const { path: path2, key, params, size, kind } = endpoint;
    const requestControls = controlsFor(options, kind);
    const position = pageQuery(options, size);
    const result = await this.#request("GET", path2, {
      ...requestControls,
      params: { ...params, ...position }
    });
    return parsePage(result, key, position, size);
  }
};
var ResourceApi = class {
  api;
  constructor(api) {
    this.api = api;
  }
};
var CollectionService = class extends ResourceApi {
  /** Fetch one page. The count is the provider's total across all matching pages. */
  async list(...[options]) {
    try {
      const input = options ?? {};
      return await this.api.list(this.endpoint(input), input);
    } catch (error) {
      return failure(error);
    }
  }
  /**
   * Collect the requested pages in order, buffering every row in memory.
   *
   * @returns A single result with the final page's metadata. Reaching `maxPages`
   *     succeeds even if `meta.hasMore` is true. A failed page discards all rows.
   */
  iterate(...[options]) {
    return collectPages(this.readPages(options));
  }
  /**
   * Yield rows in order, fetching the next page only when needed.
   * Break out of the loop to stop fetching.
   *
   * @throws {EventbriteError} During iteration if validation or a request fails.
   *     Earlier rows may already have been processed.
   */
  stream(...[options]) {
    return streamPages(this.readPages(options), options?.signal);
  }
  /**
   * Yield complete pages on demand. Save a checkpoint after processing each page.
   * When `meta.hasMore` is true, resume with `meta.continuation` if present,
   * otherwise request the next page number. Keep the same filters.
   *
   * @throws {EventbriteError} During iteration if validation or a request fails.
   */
  pages(...[options]) {
    return this.readPages(options);
  }
  /** Resolve the endpoint once, on first consumption, and retain its filters between pages. */
  readPages(options) {
    let input;
    try {
      input = snapshotOptions(options);
    } catch (error) {
      return paginate(
        () => Promise.reject(toEventbriteError(error)),
        options
      );
    }
    const { headers, signal, timeoutMs, expand } = input;
    const defaults = {
      headers,
      signal,
      timeoutMs,
      expand,
      limit: input.limit
    };
    let endpoint;
    const load = async (position) => {
      try {
        endpoint ??= this.endpoint(input);
        return await this.api.list(endpoint, {
          ...defaults,
          ...position
        });
      } catch (error) {
        throw toEventbriteError(error);
      }
    };
    return paginate(load, input);
  }
};
var snapshotOptions = (options) => {
  const input = copyLists(options ?? {});
  if (isRecord(input.expand)) input.expand = copyLists(input.expand);
  if (options?.headers !== void 0)
    input.headers = new Headers(options.headers);
  return input;
};
var copyLists = (options) => {
  const copy = { ...options };
  for (const [key, value] of Object.entries(copy))
    if (Array.isArray(value)) copy[key] = [...value];
  return copy;
};

// src/transport.ts
var import_promises = require("node:timers/promises");

// src/version.ts
var EVENTBRITE_SDK_VERSION = "1.3.1";

// src/transport.ts
var TRANSIENT = /* @__PURE__ */ new Set([408, 429, 500, 502, 503, 504]);
var READ_METHODS = /* @__PURE__ */ new Set(["GET", "HEAD", "OPTIONS"]);
var MAX_BACKOFF_MS = 1e4;
var MAX_ERROR_BODY_BYTES = 64 * 1024;
var SYSTEM_TIMING = {
  now: Date.now,
  random: Math.random,
  pause: (delay, signal) => (0, import_promises.setTimeout)(delay, void 0, { signal: signal ?? void 0 })
};
var createTransport = (config, retries = 0, timing = SYSTEM_TIMING) => {
  const fetch = config.fetch ?? globalThis.fetch;
  const timeoutMs = config.timeoutMs ?? 15e3;
  if (typeof fetch !== "function")
    throw new TypeError("Expected a Fetch implementation.");
  validateTimeout(timeoutMs);
  if (!Number.isInteger(retries) || retries < 0 || retries > 5)
    throw new RangeError("Eventbrite retries must be between 0 and 5.");
  return async (request) => {
    const duration = request.timeoutMs ?? timeoutMs;
    if (request.timeoutMs !== void 0) validateTimeout(duration);
    const repeatable = !request.singleAttempt && READ_METHODS.has(request.method) && !(request.body instanceof ReadableStream);
    const budget = repeatable ? retries : 0;
    request.headers.set(
      "User-Agent",
      buildUserAgent(config.userAgentSuffix)
    );
    for (let index = 0; ; index++) {
      if (request.signal?.aborted)
        throw new EventbriteError("ABORTED", { attempts: index });
      try {
        return await attempt(
          fetch,
          request,
          duration,
          index + 1,
          timing
        );
      } catch (error) {
        if (index >= budget || !(error instanceof EventbriteError) || !isTransient(error))
          throw error;
        const delay = error.retryAfterMs ?? Math.round((0.5 + timing.random()) * 250 * 2 ** index);
        if (delay > MAX_BACKOFF_MS) throw error;
        try {
          await timing.pause(delay, request.signal);
        } catch (reason) {
          if (!request.signal?.aborted) throw reason;
          throw new EventbriteError("ABORTED", {
            attempts: index + 1
          });
        }
      }
    }
  };
};
var isTransient = (error) => {
  if (error.status !== void 0) return TRANSIENT.has(error.status);
  return error.code === "TIMEOUT" || error.code === "NETWORK_ERROR";
};
var validateTimeout = (duration) => {
  if (!Number.isSafeInteger(duration) || duration < 1 || duration > 2147483647)
    throw new RangeError("Invalid Eventbrite timeout.");
};
var getRuntimeToken = () => {
  if (typeof globalThis !== "undefined") {
    if ("Bun" in globalThis)
      return `bun/${globalThis.Bun.version}`;
    if ("Deno" in globalThis)
      return `deno/${globalThis.Deno.version.deno}`;
  }
  if (typeof process !== "undefined" && process.versions?.node)
    return `node/${process.versions.node}`;
  if (typeof navigator !== "undefined" && navigator.userAgent)
    return "browser";
  return "unknown";
};
var getCommentBlock = () => {
  const parts = [`+https://docs.eventbrite.oss.bhodges.me`];
  if (typeof process !== "undefined" && process.platform && process.arch) {
    parts.push(process.platform, process.arch);
  }
  return `(${parts.join("; ")})`;
};
var EVENTBRITE_USER_AGENT = [
  `eventbrite-js/${EVENTBRITE_SDK_VERSION}`,
  getCommentBlock(),
  getRuntimeToken()
].join(" ");
var buildUserAgent = (userAgentSuffix) => {
  const suffix = userAgentSuffix?.trim();
  return suffix ? `${EVENTBRITE_USER_AGENT} ${suffix}` : EVENTBRITE_USER_AGENT;
};
var attempt = async (fetch, request, duration, attempts, timing) => {
  const deadline = new AbortController();
  const signal = request.signal ? AbortSignal.any([request.signal, deadline.signal]) : deadline.signal;
  const timer = setTimeout(() => deadline.abort(), duration);
  try {
    const response = await fetch(request.url, {
      method: request.method,
      body: request.body,
      headers: request.headers,
      cache: "no-store",
      credentials: "omit",
      redirect: "manual",
      signal
    });
    signal.throwIfAborted();
    if (!response.ok) {
      const data = await readErrorBody(response, signal);
      throw responseError(
        response,
        data,
        request.credentials,
        attempts,
        timing.now()
      );
    }
    const result = await parseResponse(
      response,
      request.responseType,
      attempts
    );
    signal.throwIfAborted();
    return result;
  } catch (error) {
    if (request.signal?.aborted)
      throw new EventbriteError("ABORTED", { attempts });
    if (error instanceof EventbriteError) throw error;
    throw new EventbriteError(
      deadline.signal.aborted ? "TIMEOUT" : "NETWORK_ERROR",
      { attempts }
    );
  } finally {
    clearTimeout(timer);
  }
};
var readErrorBody = async ({ body, headers }, signal) => {
  if (!body || body.locked) return void 0;
  const reader = body.getReader();
  const cancel = () => {
    void reader.cancel().catch(() => void 0);
  };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    if (/^text\/html(?:\s*;|$)/i.test(headers.get("content-type") ?? "") || Number(headers.get("content-length")) > MAX_ERROR_BODY_BYTES) {
      cancel();
      return void 0;
    }
    const decoder = new TextDecoder();
    let size = 0;
    let text = "";
    while (true) {
      const { done, value } = await reader.read();
      if (signal.aborted) return void 0;
      if (done) break;
      size += value.byteLength;
      if (size > MAX_ERROR_BODY_BYTES) {
        cancel();
        return void 0;
      }
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } catch {
    return void 0;
  } finally {
    signal.removeEventListener("abort", cancel);
    reader.releaseLock();
  }
};
var parseResponse = async (response, format = "json", attempts) => {
  if (format === "raw") return response;
  if (format === "blob") return response.blob();
  if (format === "arrayBuffer") return response.arrayBuffer();
  const text = await response.text();
  if (format === "text") return text;
  if (!text) return void 0;
  try {
    return JSON.parse(text);
  } catch {
    throw new EventbriteError("INVALID_RESPONSE", {
      status: response.status,
      attempts
    });
  }
};

// src/request.ts
var API_ROOT = "https://www.eventbriteapi.com/v3";
var METHODS = /* @__PURE__ */ new Set([
  "GET",
  "HEAD",
  "OPTIONS",
  "POST",
  "PUT",
  "PATCH",
  "DELETE"
]);
var RESPONSE_TYPES = /* @__PURE__ */ new Set([
  "json",
  "text",
  "blob",
  "arrayBuffer",
  "raw"
]);
var CREDENTIAL = /^(?:access_token|token|client_secret|api_key|password|upload_token|refresh_token|authorization)$/i;
var createRequest = (config) => {
  const rootUrl = config.baseUrl ?? API_ROOT;
  if (!URL.canParse(rootUrl) || rootUrl.includes("?") || rootUrl.includes("#"))
    throw new TypeError("Expected a secure Eventbrite API root.");
  const base = new URL(rootUrl);
  if (base.username || base.password || !isSecure(base))
    throw new TypeError("Expected a secure Eventbrite API root.");
  const token = accountToken(config);
  if (!isAccessToken(token))
    throw new TypeError(
      "Provide an Eventbrite private or access token, or set EVENTBRITE_PRIVATE_TOKEN."
    );
  const send = createTransport(config, config.retries ?? 2);
  const root = base.href.replace(/\/+$/, "");
  return async (method, path2, options = {}) => {
    try {
      const { responseType = "json", signal, timeoutMs } = options;
      if (!METHODS.has(method) || !RESPONSE_TYPES.has(responseType))
        throw new TypeError(
          "Unsupported HTTP method or response format."
        );
      if ((method === "GET" || method === "HEAD") && options.body !== void 0)
        throw new TypeError("Read requests cannot include a body.");
      const url = buildUrl(root, path2, options);
      const headers = new Headers(options.headers);
      for (const name of [
        "authorization",
        "proxy-authorization",
        "host",
        "cookie"
      ])
        if (headers.has(name))
          throw new TypeError("Reserved request header.");
      headers.set("Authorization", `Bearer ${token}`);
      if (!headers.has("Accept"))
        headers.set("Accept", "application/json");
      const credentials = [token];
      const body = encodeBody(options.body, headers, credentials);
      const result = await send({
        url: url.href,
        method,
        headers,
        body,
        credentials,
        signal,
        timeoutMs,
        responseType,
        // Obtaining a signed grant is a workflow step even though it uses GET
        singleAttempt: url.pathname.endsWith("/media/upload/") || url.pathname.endsWith("/media/upload")
      });
      return result;
    } catch (error) {
      throw toEventbriteError(error);
    }
  };
};
var accountToken = (config) => {
  if ("auth" in config) {
    const { auth } = config;
    if ("token" in config)
      throw new TypeError("Supply either auth or token.");
    if (!isRecord(auth))
      throw new TypeError("Expected an Eventbrite auth object.");
    const hasPrivateToken = Object.hasOwn(auth, "privateToken");
    const hasAccessToken = Object.hasOwn(auth, "accessToken");
    if (hasPrivateToken === hasAccessToken)
      throw new TypeError(
        "Supply exactly one of auth.privateToken or auth.accessToken."
      );
    return hasPrivateToken ? auth.privateToken : auth.accessToken;
  }
  if ("token" in config) return config.token;
  if (config.baseUrl)
    throw new TypeError("A custom API root requires an explicit token.");
  return process.env.EVENTBRITE_PRIVATE_TOKEN?.trim();
};
var isAccessToken = (token) => typeof token === "string" && /^[a-zA-Z0-9._~+/-]+=*$/.test(token);
var isSecure = (url) => url.protocol === "https:" || url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
var path = (parts, ...ids) => {
  const start = parts[0];
  if (start === void 0) throw new TypeError("Expected a path template.");
  return ids.reduce((result, id, index) => {
    if (typeof id !== "string" || !/^[\w~-]+$/.test(id))
      throw new TypeError("Invalid Eventbrite resource identifier.");
    const next = parts[index + 1];
    if (next === void 0)
      throw new TypeError("Expected a path template.");
    return result + id + next;
  }, start);
};
var buildUrl = (root, endpoint, options) => {
  const route = endpoint.split("?")[0] ?? "";
  if (!/^\/(?!\/)[\w~/-]+$/.test(route) || endpoint.includes("#"))
    throw new TypeError(
      "Expected a relative Eventbrite API path starting with /."
    );
  const url = new URL(root + endpoint);
  const query = options.params ?? {};
  for (const [name, value] of Object.entries(query)) {
    if (value === void 0 || value === null) continue;
    url.searchParams.set(
      name,
      Array.isArray(value) ? value.join(",") : String(value)
    );
  }
  const expand = options.expand;
  if (expand !== void 0 && isExpansionList(expand)) {
    url.searchParams.set("expand", join(expand));
  } else if (expand) {
    for (const [resource2, fields2] of Object.entries(expand))
      url.searchParams.set(`expand.${resource2}`, join(fields2));
  }
  for (const key of url.searchParams.keys())
    if (CREDENTIAL.test(key))
      throw new TypeError(
        "Pass credentials to the client instead of the query string."
      );
  return url;
};
var join = (value) => typeof value === "string" ? value : value.join(",");
var isExpansionList = (value) => typeof value === "string" || Array.isArray(value);
var encodeBody = (value, headers, credentials) => {
  if (value instanceof FormData || value instanceof URLSearchParams) {
    for (const [key, entry] of value)
      if (CREDENTIAL.test(key) && typeof entry === "string")
        credentials.push(entry);
    return value;
  }
  if (value === void 0 || typeof value === "string" || value instanceof Blob || value instanceof ArrayBuffer)
    return value;
  if (ArrayBuffer.isView(value))
    return new Uint8Array(
      value.buffer,
      value.byteOffset,
      value.byteLength
    ).slice();
  if (value instanceof ReadableStream)
    throw new TypeError("Use a buffered request body.");
  if (!headers.has("Content-Type"))
    headers.set("Content-Type", "application/json");
  const json = JSON.stringify(value, (key, field) => {
    if (CREDENTIAL.test(key) && typeof field === "string")
      credentials.push(field);
    return field;
  });
  if (json === void 0)
    throw new TypeError("Expected a serialisable body.");
  return json;
};

// src/attendees.ts
var AttendeesApi = class extends CollectionService {
  /** An incremental filter stays in effect across every page of an export. */
  endpoint(options) {
    const base = { key: "attendees", kind: "attendee" };
    if (options.organization !== void 0) {
      if (options.status !== void 0 && !["attending", "not_attending"].includes(options.status))
        throw new EventbriteError("INVALID_FILTER");
      return {
        ...base,
        path: path`/organizations/${options.organization}/attendees/`,
        params: filters(
          options,
          ["organization"],
          ["status", "changed_since"]
        )
      };
    }
    if (options.last_item_seen !== void 0 && !options.changed_since?.trim())
      throw new EventbriteError("INVALID_FILTER");
    return {
      ...base,
      path: path`/events/${options.event}/attendees/`,
      params: filters(
        options,
        ["event"],
        ["status", "changed_since", "attendee_ids", "last_item_seen"]
      )
    };
  }
  /** Read a single attendee in the context of their event. */
  get(options) {
    return toResult(
      () => this.api.get(
        path`/events/${options.event}/attendees/${options.attendee}/`,
        options,
        void 0,
        "attendee"
      )
    );
  }
};

// src/catalog.ts
var VenuesApi = class extends CollectionService {
  /** Browse the organisation's reusable locations. */
  endpoint(options) {
    return {
      path: path`/organizations/${options.organization}/venues/`,
      key: "venues",
      params: filters(options, ["organization"])
    };
  }
  /** Resolve a venue reference to its address and available coordinates. */
  get(options) {
    return toResult(
      () => this.api.get(path`/venues/${options.venue}/`, options)
    );
  }
  /** Register a venue for use across the organisation's events. */
  create(options) {
    return toResult(
      () => this.api.post(
        path`/organizations/${options.organization}/venues/`,
        { venue: options.input },
        options
      )
    );
  }
  /** Change shared venue details for all events using this location. */
  update(options) {
    return toResult(
      () => this.api.post(
        path`/venues/${options.venue}/`,
        { venue: options.input },
        options
      )
    );
  }
};
var CategoriesApi = class extends CollectionService {
  /** Browse top-level subjects, including any nested subcategories. */
  endpoint(options) {
    return {
      path: "/categories/",
      key: "categories",
      params: filters(options, [])
    };
  }
  /** Resolve an event's subject classification by category ID. */
  get(options) {
    return toResult(
      () => this.api.get(
        path`/categories/${options.category}/`,
        options
      )
    );
  }
};
var SubcategoriesApi = class extends CollectionService {
  /** Browse all subjects independently of their parent categories. */
  endpoint(options) {
    return {
      path: "/subcategories/",
      key: "subcategories",
      params: filters(options, [])
    };
  }
  /** Resolve the `subcategory` record and any included parent category. */
  get(options) {
    return toResult(
      () => this.api.get(
        path`/subcategories/${options.subcategory}/`,
        options
      )
    );
  }
};
var FormatsApi = class extends CollectionService {
  /** Browse presentation formats available for an event. */
  endpoint(options) {
    return {
      path: "/formats/",
      key: "formats",
      params: filters(options, [])
    };
  }
  /** Look up the display labels for an event format. */
  get(options) {
    return toResult(
      () => this.api.get(path`/formats/${options.format}/`, options)
    );
  }
};

// src/commerce.ts
var DiscountsApi = class extends CollectionService {
  /**
   * Restrict the search to one organisation and the requested discount scope.
   *
   * @param options - Event scope requires an event ID. Exact and approximate
   *     code searches are mutually exclusive.
   *
   * @returns The scoped route, native filters and variable page size policy.
   */
  endpoint(options) {
    const { scope, event_id, code, code_filter } = options;
    if (!["event", "multi_events", "user"].includes(scope) || (scope === "event" ? !event_id?.trim() : event_id !== void 0) || code !== void 0 && code_filter !== void 0)
      throw new EventbriteError("INVALID_FILTER");
    return {
      path: path`/organizations/${options.organization}/discounts/`,
      key: "discounts",
      kind: "discount",
      size: "variable",
      params: filters(
        options,
        ["organization"],
        [
          "scope",
          "event_id",
          "code_filter",
          "code",
          "type",
          "ticket_group_id",
          "order_by",
          "hold_ids"
        ]
      )
    };
  }
  /** Read a discount and any requested event, ticket group or seating information. */
  get(options) {
    return toResult(
      () => this.api.get(
        path`/discounts/${options.discount}/`,
        options,
        void 0,
        "discount"
      )
    );
  }
  /** Define a price reduction or access code for eligible tickets. */
  create(options) {
    return toResult(
      () => this.api.post(
        path`/organizations/${options.organization}/discounts/`,
        { discount: options.input },
        options
      )
    );
  }
  /** Change only the supplied terms of an existing promotion. */
  update(options) {
    return toResult(
      () => this.api.post(
        path`/discounts/${options.discount}/`,
        { discount: options.input },
        options
      )
    );
  }
  /** Remove an unused discount and return its identifier and deletion flag. */
  delete(options) {
    return toResult(
      () => this.api.remove(
        path`/discounts/${options.discount}/`,
        options
      )
    );
  }
};
var PricingApi = class extends CollectionService {
  /** Keep the trailing slash used by the existing client on fee rate reads. */
  endpoint(options) {
    if (!options.country?.trim() || !options.currency?.trim())
      throw new EventbriteError("INVALID_FILTER");
    return {
      path: "/pricing/fee_rates/",
      key: "fee_rates",
      params: filters(
        options,
        [],
        [
          "country",
          "currency",
          "plan",
          "payment_type",
          "channel",
          "item_type"
        ]
      )
    };
  }
  /** Look up one page of fees. Use list, iterate or stream with the same filters. */
  feeRates(options) {
    return this.list(options);
  }
  /**
   * Estimate the fees and taxes for one item before a sale.
   *
   * @param options - Base price in minor units, country, scope and request controls.
   *
   * @returns The buyer total, fees, taxes and organiser share.
   *
   * @example
   * const { data, error } = await client.pricing.calculate({
   *     input: {
   *         base_price: "AUD,2500",
   *         country: "AU",
   *         scope: { type: "event", identifier: eventId },
   *     },
   * });
   */
  calculate(options) {
    return toResult(
      () => this.api.post(
        "/pricing/calculate_price_for_item/",
        options.input,
        options
      )
    );
  }
};
var ReportsApi = class extends ResourceApi {
  /**
   * Aggregate sales for events owned by an organisation.
   *
   * @example
   * const report = await client.reports.sales({
   *     organization: organizationId,
   *     event_ids: [eventId],
   *     group_by: "currency",
   * });
   */
  sales(options) {
    return toResult(
      () => this.api.get(
        path`/organizations/${options.organization}/reports/sales/`,
        options,
        reportParams(options)
      )
    );
  }
  /** Compare registrations and orders across an organisation's events. */
  attendees(options) {
    return toResult(
      () => this.api.get(
        path`/organizations/${options.organization}/reports/attendees/`,
        options,
        reportParams(options)
      )
    );
  }
};
var reportParams = (options) => {
  const ids = typeof options.event_ids === "string" ? [options.event_ids] : options.event_ids;
  if (!Array.isArray(ids) || !ids.length || ids.some((id) => typeof id !== "string" || !id.trim()))
    throw new EventbriteError("INVALID_FILTER");
  return filters(
    options,
    ["organization"],
    [
      "event_ids",
      "event_status",
      "start_date",
      "end_date",
      "filter_by",
      "group_by",
      "period",
      "date_facet",
      "timezone"
    ]
  );
};

// src/content.ts
var DisplaySettingsApi = class extends ResourceApi {
  /** Inspect event listing visibility and terminology. */
  get(options) {
    return toResult(
      () => this.api.get(
        path`/events/${options.event}/display_settings/`,
        options
      )
    );
  }
  /** Change the supplied display flags for this event listing. */
  update(options) {
    return toResult(
      () => this.api.post(
        path`/events/${options.event}/display_settings/`,
        { display_settings: options.input },
        options
      )
    );
  }
};
var StructuredContentApi = class extends ResourceApi {
  /** Read the published listing, or use `purpose: "digital_content"` for the online page. */
  published(options) {
    return toResult(
      () => this.api.get(
        path`/events/${options.event}/structured_content/`,
        options,
        { purpose: options.purpose, ...pageQuery(options) }
      )
    );
  }
  /** Read the current draft and its `page_version_number` before replacing content. */
  working(options) {
    return toResult(
      () => this.api.get(
        path`/events/${options.event}/structured_content/edit/`,
        options,
        { purpose: options.purpose, ...pageQuery(options) }
      )
    );
  }
  /**
   * Replace the modules on a versioned event page.
   *
   * @param options - Event, current draft version and the full set of modules
   *     to retain. Include `publish: true` to publish them.
   *
   * @returns The saved page and new version, or a service error. If the
   *     version is stale, read the working copy before merging changes.
   *
   * @example
   * const { data, error } = await client.structuredContent.working({ event });
   * if (!error) await client.structuredContent.set({
   *     event,
   *     version: data.page_version_number,
   *     input: {
   *         modules: [{ type: "text", data: { body: { text: "Doors at 7" } } }],
   *         publish: false,
   *     },
   * });
   */
  set(options) {
    return toResult(() => {
      const { version } = options;
      if (typeof version === "number" && (!Number.isSafeInteger(version) || version < 0))
        throw new TypeError("Expected a non-negative content version.");
      const id = typeof version === "number" ? String(version) : version;
      return this.api.post(
        path`/events/${options.event}/structured_content/${id}/`,
        options.input,
        options
      );
    });
  }
};
var TextOverridesApi = class extends ResourceApi {
  /** Resolve text codes in a locale, optionally scoped to an event or venue. */
  get(options) {
    return toResult(
      () => this.api.get(
        path`/organizations/${options.organization}/text_overrides/`,
        options,
        filters(
          options,
          ["organization"],
          ["text_codes", "locale", "event_id", "venue_id"]
        )
      )
    );
  }
  /** Apply replacement messages to the selected organisation, event or venue. */
  create(options) {
    return toResult(
      () => this.api.post(
        path`/organizations/${options.organization}/text_overrides/`,
        options.input,
        options
      )
    );
  }
};

// src/events.ts
var dateRange = ["start_date.range_start", "start_date.range_end"];
var EventsApi = class extends CollectionService {
  /** Only organisation event lists accept a configurable page size. */
  endpoint(options) {
    const base = { key: "events", kind: "event" };
    if (options.organization !== void 0)
      return {
        ...base,
        path: path`/organizations/${options.organization}/events/`,
        size: "variable",
        params: filters(
          options,
          ["organization"],
          [
            "name_filter",
            "currency_filter",
            "order_by",
            "series_filter",
            "show_series_parent",
            "status",
            "event_group_id",
            "collection_id",
            "time_filter",
            "venue_filter",
            "organizer_filter",
            "inventory_type_filter",
            "event_ids_to_exclude",
            "event_ids",
            "collection_ids_to_exclude"
          ]
        )
      };
    if (options.venue !== void 0)
      return {
        ...base,
        path: path`/venues/${options.venue}/events/`,
        params: filters(
          options,
          ["venue"],
          [...dateRange, "status", "order_by", "only_public"]
        )
      };
    return {
      ...base,
      path: path`/series/${options.series}/events/`,
      params: filters(options, ["series"], [...dateRange, "time_filter"])
    };
  }
  /** Retrieve an event with the requested optional relationships in one call. */
  get(options) {
    return toResult(
      () => this.api.get(
        path`/events/${options.event}/`,
        options,
        void 0,
        "event"
      )
    );
  }
  /** Read the separately hosted event description. */
  description(options) {
    return toResult(
      () => this.api.get(
        path`/events/${options.event}/description/`,
        options
      )
    );
  }
  /** Read the parent event for a recurring series. */
  getSeries(options) {
    return toResult(
      () => this.api.get(
        path`/series/${options.series}/`,
        options,
        void 0,
        "event"
      )
    );
  }
  /** Create a draft. Publication is a separate action. */
  create(options) {
    return toResult(
      () => this.api.post(
        path`/organizations/${options.organization}/events/`,
        { event: options.input },
        options
      )
    );
  }
  /** Submit only the changes to the event, preserving explicit null values. */
  update(options) {
    return toResult(
      () => this.api.post(
        path`/events/${options.event}/`,
        { event: options.input },
        options
      )
    );
  }
  /** Schedule occurrences using a recurrence rule and duration in seconds. */
  createSchedule(options) {
    return toResult(
      () => this.api.post(
        path`/events/${options.event}/schedules/`,
        { schedule: options.input },
        options
      )
    );
  }
  /** Copy an event with optional overrides for the new draft. */
  copy(options) {
    return toResult(
      () => this.api.post(
        path`/events/${options.event}/copy/`,
        options.input ?? {},
        options
      )
    );
  }
  /** Publish the event once ticketing and listing details are ready. */
  publish(options) {
    return toResult(
      () => this.api.post(
        path`/events/${options.event}/publish/`,
        void 0,
        options
      )
    );
  }
  /** Return the event to draft status. */
  unpublish(options) {
    return toResult(
      () => this.api.post(
        path`/events/${options.event}/unpublish/`,
        void 0,
        options
      )
    );
  }
  /** Cancel an event without deleting it. */
  cancel(options) {
    return toResult(
      () => this.api.post(
        path`/events/${options.event}/cancel/`,
        void 0,
        options
      )
    );
  }
  /** Delete the event and retain the provider acknowledgement. */
  delete(options) {
    return toResult(
      () => this.api.remove(path`/events/${options.event}/`, options)
    );
  }
};

// src/inventory.ts
var CapacityApi = class extends ResourceApi {
  /** Inspect event-wide inventory totals and any reserved holds. */
  get(options) {
    return toResult(
      () => this.api.get(
        path`/events/${options.event}/capacity_tier/`,
        options
      )
    );
  }
  /** Supply `capacity_total` when adding holds to an event without a capacity. */
  update(options) {
    return toResult(
      () => this.api.post(
        path`/events/${options.event}/capacity_tier/`,
        { capacity_tier: options.input },
        options
      )
    );
  }
};
var InventoryTiersApi = class extends CollectionService {
  /** Filter allocations by seat map or contribution to event capacity. */
  endpoint(options) {
    return {
      path: path`/events/${options.event}/inventory_tiers/`,
      key: "inventory_tiers",
      params: filters(
        options,
        ["event"],
        ["seatmap_number", "count_against_event_capacity"]
      ),
      kind: "inventory_tier"
    };
  }
  /** Inspect one allocation and optionally expand its image. */
  get(options) {
    return toResult(
      () => this.api.get(
        path`/events/${options.event}/inventory_tiers/${options.inventoryTier}/`,
        options,
        void 0,
        "inventory_tier"
      )
    );
  }
  /** Allocate inventory to a new tier under `inventory_tier`. */
  create(options) {
    return toResult(
      () => this.api.post(
        path`/events/${options.event}/inventory_tiers/`,
        { inventory_tier: options.input },
        options
      )
    );
  }
  /** Create multiple tiers in one call with no existing tier IDs. */
  createMany(options) {
    return toResult(
      () => this.api.post(
        path`/events/${options.event}/inventory_tiers/`,
        { inventory_tiers: options.input },
        options
      )
    );
  }
  /** Adjust one allocation or reassign quantities between holds. */
  update(options) {
    return toResult(
      () => this.api.post(
        path`/events/${options.event}/inventory_tiers/${options.inventoryTier}/`,
        { inventory_tier: options.input },
        options
      )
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
  updateMany(options) {
    return toResult(
      () => this.api.post(
        path`/events/${options.event}/inventory_tiers/`,
        { inventory_tiers: options.input },
        options
      )
    );
  }
  /** Remove an allocation and preserve the provider's boolean or string deletion flag. */
  delete(options) {
    return toResult(
      () => this.api.remove(
        path`/events/${options.event}/inventory_tiers/${options.inventoryTier}/`,
        options
      )
    );
  }
};
var SeatMapsApi = class extends CollectionService {
  /** Eventbrite currently returns all matching layouts in a single response. */
  endpoint(options) {
    return {
      path: path`/organizations/${options.organization}/seatmaps/`,
      key: "seatmaps",
      params: filters(
        options,
        ["organization"],
        ["venue_id", "venue_name_filter"]
      ),
      size: "unpaged",
      kind: "seatmap"
    };
  }
  /** Copy a reusable seating layout into an event. */
  create(options) {
    return toResult(
      () => this.api.post(
        path`/events/${options.event}/seatmaps/`,
        options.input,
        options
      )
    );
  }
};

// src/media.ts
var UPLOAD_PATH = "/media/upload/";
var EVENTBRITE_BUCKET = "https://s3.amazonaws.com/eventbrite-uploader-incoming-prod/";
var media = (request, config) => {
  const fetchFile = config.fetch ?? globalThis.fetch;
  const defaultTimeout = config.timeoutMs ?? 15e3;
  const prepare = async ({
    type,
    headers,
    signal,
    timeoutMs
  }) => {
    if (!nonEmpty(type)) throw new TypeError("An image type is required.");
    const grant = await request("GET", UPLOAD_PATH, {
      params: { type },
      headers,
      signal,
      timeoutMs
    });
    if (!isGrant(grant)) throw new EventbriteError("INVALID_UPLOAD_GRANT");
    return grant;
  };
  const complete = async ({
    upload_token,
    crop_mask,
    headers,
    signal,
    timeoutMs
  }) => {
    if (!nonEmpty(upload_token))
      throw new TypeError("An upload token is required.");
    const response = await request("POST", UPLOAD_PATH, {
      body: { upload_token, crop_mask },
      headers,
      signal,
      timeoutMs
    });
    return readImage(response);
  };
  return {
    get: (options) => toResult(async () => {
      const { media: media2, width, height, headers, signal, timeoutMs } = options;
      const response = await request("GET", path`/media/${media2}/`, {
        params: { width, height },
        headers,
        signal,
        timeoutMs
      });
      return readImage(response);
    }),
    prepareUpload: (options) => toResult(() => prepare(options)),
    completeUpload: (options) => toResult(() => complete(options)),
    upload: (options) => toResult(async () => {
      const {
        file,
        filename,
        crop_mask,
        headers,
        signal,
        timeoutMs
      } = options;
      if (!(file instanceof Blob))
        throw new TypeError("An image Blob is required.");
      const grant = await prepare(options);
      await transfer(
        fetchFile,
        grant,
        { file, filename, signal },
        timeoutMs ?? defaultTimeout
      );
      return complete({
        upload_token: grant.upload_token,
        crop_mask,
        headers,
        signal,
        timeoutMs
      });
    })
  };
};
var readImage = (response) => {
  const image = isRecord(response) && "image" in response ? response.image : response;
  if (!isImage(image)) throw new EventbriteError("INVALID_RESPONSE");
  return image;
};
var isImage = (value) => isRecord(value) && nonEmpty(value.id) && nonEmpty(value.url);
var isGrant = (grant) => isRecord(grant) && grant.upload_method === "POST" && nonEmpty(grant.upload_url) && URL.canParse(grant.upload_url) && nonEmpty(grant.upload_token) && nonEmpty(grant.file_parameter_name) && isRecord(grant.upload_data) && !Object.hasOwn(grant.upload_data, grant.file_parameter_name) && Object.values(grant.upload_data).every(
  (value) => typeof value === "string"
);
var nonEmpty = (value) => typeof value === "string" && value.trim().length > 0;
var transfer = async (fetchFile, grant, {
  file,
  filename,
  signal
}, timeoutMs) => {
  const target = new URL(grant.upload_url);
  if (target.protocol !== "https:" || target.username || target.password || target.origin !== "https://www.eventbrite.com" && target.href !== EVENTBRITE_BUCKET)
    throw new EventbriteError("INVALID_UPLOAD_DESTINATION");
  const form = new FormData();
  for (const [key, value] of Object.entries(grant.upload_data))
    form.append(key, value);
  form.append(
    grant.file_parameter_name,
    file,
    filename ?? (file instanceof File ? file.name : "image")
  );
  const deadline = new AbortController();
  const combined = signal ? AbortSignal.any([signal, deadline.signal]) : deadline.signal;
  const timer = setTimeout(() => deadline.abort(), timeoutMs);
  let response;
  try {
    combined.throwIfAborted();
    response = await fetchFile(target.href, {
      body: form,
      method: "POST",
      signal: combined,
      redirect: "error",
      credentials: "omit"
    });
    await response.body?.cancel();
    combined.throwIfAborted();
  } catch {
    if (signal?.aborted) throw new EventbriteError("ABORTED");
    throw new EventbriteError(
      deadline.signal.aborted ? "TIMEOUT" : "UPLOAD_FAILED",
      { attempts: 1 }
    );
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok)
    throw new EventbriteError("UPLOAD_FAILED", {
      status: response.status,
      attempts: 1
    });
};

// src/orders.ts
var orderFilters = [
  "status",
  "changed_since",
  "only_emails",
  "exclude_emails"
];
var OrdersApi = class extends CollectionService {
  /** Only event orders support filtering by refund request status. */
  endpoint(options) {
    const base = { key: "orders", kind: "order" };
    if (options.organization !== void 0)
      return {
        ...base,
        path: path`/organizations/${options.organization}/orders/`,
        params: filters(options, ["organization"], orderFilters)
      };
    if (options.user !== void 0)
      return {
        ...base,
        path: path`/users/${options.user}/orders/`,
        params: filters(
          options,
          ["user"],
          ["changed_since", "time_filter"]
        )
      };
    return {
      ...base,
      path: path`/events/${options.event}/orders/`,
      params: filters(
        options,
        ["event"],
        [...orderFilters, "last_item_seen", "refund_request_statuses"]
      )
    };
  }
  /** Read an order and its requested relationships. */
  get(options) {
    return toResult(
      () => this.api.get(
        path`/orders/${options.order}/`,
        options,
        void 0,
        "order"
      )
    );
  }
  /** Check which fees are retained for a potential refund. */
  getRetentionPolicy(options) {
    return toResult(
      () => this.api.get(
        path`/orders/${options.order}/get_retention_policy_information/`,
        options,
        {
          refund_reason_code: options.refund_reason_code,
          total_refund_amount: options.total_refund_amount
        }
      )
    );
  }
  /** Submit one refund on an eligible account. Check error even when data is null. */
  refund(options) {
    return toResult(() => {
      if (!options.input?.reason?.trim())
        throw new TypeError("A refund reason is required.");
      return this.api.submit(
        path`/orders/${options.order}/refunds/`,
        options.input,
        options
      );
    });
  }
};

// src/organizations.ts
var OrganizationsApi = class extends CollectionService {
  /** Treat an omitted user as the account bound to this client. */
  endpoint(options) {
    const user = options.user === void 0 ? "me" : options.user;
    return {
      path: path`/users/${user}/organizations/`,
      key: "organizations",
      params: filters(options, ["user"])
    };
  }
};
var MembersApi = class extends CollectionService {
  /** Use the organisation ID, which is distinct from a public organiser profile ID. */
  endpoint(options) {
    return {
      path: path`/organizations/${options.organization}/members/`,
      key: "members",
      params: filters(options, ["organization"])
    };
  }
};
var RolesApi = class extends CollectionService {
  /** Roles use continuation tokens and may omit the total number of records. */
  endpoint(options) {
    return {
      path: path`/organizations/${options.organization}/roles/`,
      key: "roles",
      size: "cursor",
      params: filters(options, ["organization"])
    };
  }
};

// src/questions.ts
var QuestionsApi = class extends CollectionService {
  /** Request the organiser's view of custom questions with `as_owner`. */
  endpoint(options) {
    return {
      path: path`/events/${options.event}/questions/`,
      key: "questions",
      params: filters(options, ["event"], ["as_owner"])
    };
  }
  /** Resolve a custom question and any answer choices or ticket restrictions. */
  get(options) {
    return toResult(
      () => this.api.get(
        path`/events/${options.event}/questions/${options.question}/`,
        options
      )
    );
  }
  /**
   * Add a custom question to a registration form.
   *
   * @param options - Event ID, prompt, input type and optional answer rules.
   *
   * @returns The saved question with its assigned ID, or a service error.
   *
   * @example
   * await client.questions.create({
   *     event,
   *     input: {
   *         question: { html: "What is your preferred name?" },
   *         type: "text",
   *         respondent: "attendee",
   *     },
   * });
   */
  create(options) {
    return toResult(
      () => this.api.post(
        path`/events/${options.event}/questions/`,
        { question: options.input },
        options
      )
    );
  }
  /** Remove a custom question from this event's registration form. */
  delete(options) {
    return toResult(
      () => this.api.remove(
        path`/events/${options.event}/questions/${options.question}/`,
        options
      )
    );
  }
};
var DefaultQuestionsApi = class extends CollectionService {
  /** Set `include_all` to include built-in fields absent from the current form. */
  endpoint(options) {
    return {
      path: path`/events/${options.event}/canned_questions/`,
      key: "questions",
      params: filters(options, ["event"], ["include_all"])
    };
  }
  /** Look up a built-in field by ID. Use the list to read its label and input type. */
  get(options) {
    return toResult(
      () => this.api.get(
        path`/events/${options.event}/canned_questions/${options.question}/`,
        options
      )
    );
  }
  /** Enable a built-in field by `canned_type`. Include the required flag. */
  create(options) {
    return toResult(
      () => this.api.post(
        path`/events/${options.event}/canned_questions/`,
        { question: options.input },
        options
      )
    );
  }
  /** Change registration rules and return the updated field. */
  update(options) {
    return toResult(
      () => this.api.post(
        path`/events/${options.event}/canned_questions/${options.question}/`,
        { question: options.input },
        options
      )
    );
  }
  /** Remove a built-in field from this event's registration form. */
  delete(options) {
    return toResult(
      () => this.api.remove(
        path`/events/${options.event}/canned_questions/${options.question}/`,
        options
      )
    );
  }
};

// src/tickets.ts
var TicketClassesApi = class extends CollectionService {
  /** Keep promo codes on the buyer route and private hold filters on the organiser route. */
  endpoint(options) {
    const scope = ["event", "forSale"];
    if (options.forSale)
      return {
        path: path`/events/${options.event}/ticket_classes/for_sale/`,
        key: "ticket_classes",
        params: filters(options, scope, ["pos", "code", "hold_id"]),
        kind: "ticket_class"
      };
    return {
      path: path`/events/${options.event}/ticket_classes/`,
      key: "ticket_classes",
      params: filters(options, scope, [
        "pos",
        "category",
        "include_holds"
      ]),
      kind: "ticket_class"
    };
  }
  /** Inspect sale conditions, with optional event and image expansions. */
  get(options) {
    return toResult(
      () => this.api.get(
        path`/events/${options.event}/ticket_classes/${options.ticketClass}/`,
        options,
        void 0,
        "ticket_class"
      )
    );
  }
  /**
   * Read tickets available to a buyer. For automatic pagination use
   * `ticketClasses.iterate({ event, forSale: true })`.
   *
   * @param options - Event ID and optional point of sale, access code or hold.
   *
   * @returns One page of available tickets or a service error.
   */
  forSale(options) {
    return this.list({ ...options, forSale: true });
  }
  /**
   * Add a ticket type to an event.
   *
   * @param options - Event ID and sale terms. Express `cost` as currency
   *     and minor units.
   *
   * @returns The saved class with its assigned ID, or a service error.
   *
   * @example
   * const ticket = await client.ticketClasses.create({
   *     event,
   *     input: { name: "Admission", quantity_total: 100, cost: "AUD,2500" },
   * });
   */
  create(options) {
    return toResult(
      () => this.api.post(
        path`/events/${options.event}/ticket_classes/`,
        { ticket_class: options.input },
        options
      )
    );
  }
  /** Change selected prices, sale dates or availability on an existing class. */
  update(options) {
    return toResult(
      () => this.api.post(
        path`/events/${options.event}/ticket_classes/${options.ticketClass}/`,
        { ticket_class: options.input },
        options
      )
    );
  }
};
var TicketGroupsApi = class extends CollectionService {
  /** Find groups in one organisation, optionally filtering by status. */
  endpoint(options) {
    return {
      path: path`/organizations/${options.organization}/ticket_groups/`,
      key: "ticket_groups",
      params: filters(options, ["organization"], ["status"])
    };
  }
  /** Inspect a group and any ticket mappings across its events. */
  get(options) {
    return toResult(
      () => this.api.get(
        path`/ticket_groups/${options.ticketGroup}/`,
        options
      )
    );
  }
  /** Group tickets across events with `event_ticket_ids` keyed by event ID. */
  create(options) {
    return toResult(
      () => this.api.post(
        path`/organizations/${options.organization}/ticket_groups/`,
        { ticket_group: options.input },
        options
      )
    );
  }
  /** Change a group's details or its ticket assignments. */
  update(options) {
    return toResult(
      () => this.api.post(
        path`/ticket_groups/${options.ticketGroup}/`,
        { ticket_group: options.input },
        options
      )
    );
  }
  /**
   * Replace all group memberships for a single ticket class.
   *
   * @param options - Organisation, event, ticket class and the complete set
   *     of group IDs to keep. An empty array removes every membership.
   *
   * @returns A result with null data. Check `error` to detect failure.
   *
   * @example
   * const { error } = await client.ticketGroups.setForTicketClass({
   *     organization, event, ticketClass,
   *     input: { ticket_group_ids: [groupId] },
   * });
   */
  setForTicketClass(options) {
    return toResult(
      () => this.api.submit(
        path`/organizations/${options.organization}/events/${options.event}/ticket_classes/${options.ticketClass}/ticket_groups/`,
        options.input,
        options
      )
    );
  }
  /** Remove an organisation's ticket group. */
  delete(options) {
    return toResult(
      () => this.api.remove(
        path`/ticket_groups/${options.ticketGroup}/`,
        options
      )
    );
  }
};
var TicketBuyerSettingsApi = class extends ResourceApi {
  /** Inspect buyer confirmation, survey and refund settings. */
  get(options) {
    return toResult(
      () => this.api.get(
        path`/events/${options.event}/ticket_buyer_settings/`,
        options
      )
    );
  }
  /** Configure checkout rules. A `redirect_url` overrides the confirmation message. */
  update(options) {
    return toResult(
      () => this.api.post(
        path`/events/${options.event}/ticket_buyer_settings/`,
        { ticket_buyer_settings: options.input },
        options
      )
    );
  }
};

// src/users.ts
var UserApi = class extends ResourceApi {
  /**
   * Identify the account represented by this client's bearer token.
   *
   * @param options - Optional headers, deadline and cancellation signal.
   *
   * @returns The signed-in user's profile with any available email addresses.
   */
  me(options = {}) {
    return toResult(() => this.api.get("/users/me/", options));
  }
  /**
   * Look up a profile using the current account's permissions.
   *
   * @param options - The Eventbrite user ID and request controls.
   *
   * @returns The profile fields visible to the caller.
   */
  get(options) {
    return toResult(
      () => this.api.get(path`/users/${options.user}/`, options)
    );
  }
};

// src/webhooks.ts
var WebhooksApi = class extends CollectionService {
  /** Scope subscription reads to the organisation that owns them. */
  endpoint(options) {
    return {
      path: path`/organizations/${options.organization}/webhooks/`,
      key: "webhooks",
      params: filters(options, ["organization"])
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
  create(options) {
    return toResult(() => {
      const { actions, endpoint_url, event_id } = options.input;
      if (!endpoint_url?.trim())
        throw new TypeError("Expected a webhook endpoint.");
      return this.api.post(
        path`/organizations/${options.organization}/webhooks/`,
        {
          endpoint_url,
          actions: Array.isArray(actions) ? actions.join(",") : actions,
          event_id
        },
        options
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
  delete(options) {
    return toResult(
      () => this.api.remove(
        path`/webhooks/${options.webhook}/`,
        options
      )
    );
  }
};

// src/env.ts
var keys = () => {
  const appKey = process.env.EVENTBRITE_API_KEY?.trim();
  if (!appKey) throw new TypeError("An Eventbrite API key is required.");
  return {
    EVENTBRITE_API_KEY: appKey,
    EVENTBRITE_CLIENT_SECRET: process.env.EVENTBRITE_CLIENT_SECRET?.trim() || void 0,
    EVENTBRITE_PRIVATE_TOKEN: process.env.EVENTBRITE_PRIVATE_TOKEN?.trim() || void 0,
    NEXT_PUBLIC_EVENTBRITE_PUBLIC_TOKEN: process.env.NEXT_PUBLIC_EVENTBRITE_PUBLIC_TOKEN?.trim() || void 0
  };
};

// src/oauth.ts
var AUTHORIZE_URL = "https://www.eventbrite.com/oauth/authorize";
var TOKEN_URL = "https://www.eventbrite.com/oauth/token";
var RESERVED = [
  "state",
  "code",
  "access_token",
  "error",
  "error_description",
  "token_type",
  "expires_in"
];
var createOAuth = (config = {}) => {
  const env = "clientId" in config ? void 0 : keys();
  const clientId = config.clientId ?? env?.EVENTBRITE_API_KEY;
  const secret = config.clientSecret ?? env?.EVENTBRITE_CLIENT_SECRET;
  if (!clientId?.trim())
    throw new TypeError("An Eventbrite client ID is required.");
  const send = createTransport(config);
  const authorize = (redirectUri, responseType = "code") => {
    validateRedirect(redirectUri);
    const state = crypto.randomUUID();
    const url = new URL(AUTHORIZE_URL);
    url.search = new URLSearchParams({
      response_type: responseType,
      client_id: clientId,
      redirect_uri: redirectUri,
      state
    }).toString();
    return { url: url.href, state, redirectUri, responseType };
  };
  const exchangeCode = async (code, redirectUri, signal) => {
    validateRedirect(redirectUri);
    if (!secret?.trim())
      throw new TypeError(
        "Code exchange requires EVENTBRITE_CLIENT_SECRET."
      );
    if (!code.trim())
      throw new TypeError("An authorization code is required.");
    const data = await send({
      url: TOKEN_URL,
      method: "POST",
      headers: new Headers({
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json"
      }),
      body: new URLSearchParams({
        grant_type: "authorization_code",
        client_id: clientId,
        client_secret: secret,
        redirect_uri: redirectUri,
        code
      }).toString(),
      credentials: [secret, code],
      signal
    });
    if (!isRecord(data))
      throw new EventbriteError("INVALID_OAUTH_RESPONSE");
    return readToken(data);
  };
  const complete = async (callback, expected, signal) => {
    const params = callbackParams(callback, expected);
    if (params.has("error"))
      throw new EventbriteError(
        params.get("error") === "access_denied" ? "ACCESS_DENIED" : "OAUTH_ERROR"
      );
    if (expected.responseType === "token" && !params.has("code"))
      return readToken(Object.fromEntries(params));
    const code = params.get("code");
    if (expected.responseType !== "code" || !code || params.has("access_token"))
      throw new EventbriteError("INVALID_OAUTH_RESPONSE");
    return exchangeCode(code, expected.redirectUri, signal);
  };
  return { authorize, complete, exchangeCode };
};
var parseUrl = (value) => {
  if (!URL.canParse(value)) throw new TypeError("Invalid OAuth URL.");
  return new URL(value);
};
var validateRedirect = (value) => {
  const url = parseUrl(value);
  if (!isSecure(url) || url.username || url.password || url.hash || RESERVED.some((key) => url.searchParams.has(key)))
    throw new TypeError("Invalid Eventbrite redirect URI.");
  return url;
};
var callbackParams = (callback, expected) => {
  const url = parseUrl(callback);
  const target = validateRedirect(expected.redirectUri);
  if (url.origin !== target.origin || url.pathname !== target.pathname || url.username || url.password)
    throw new EventbriteError("INVALID_REDIRECT");
  for (const [name, value] of target.searchParams)
    if (url.searchParams.getAll(name).length !== 1 || url.searchParams.get(name) !== value)
      throw new EventbriteError("INVALID_REDIRECT");
  const params = new URLSearchParams(url.search);
  if (expected.responseType === "token") {
    for (const [name, value] of new URLSearchParams(url.hash.slice(1)))
      params.append(name, value);
  } else if (url.hash) throw new EventbriteError("INVALID_OAUTH_RESPONSE");
  if (!expected.state || params.get("state") !== expected.state || params.getAll("state").length !== 1)
    throw new EventbriteError("INVALID_STATE");
  for (const name of RESERVED)
    if (params.getAll(name).length > 1)
      throw new EventbriteError("INVALID_OAUTH_RESPONSE");
  return params;
};
var readToken = (data) => {
  if (!isAccessToken(data.access_token))
    throw new EventbriteError("INVALID_OAUTH_RESPONSE");
  const result = { access_token: data.access_token };
  if (typeof data.token_type === "string")
    result.token_type = data.token_type;
  if (data.expires_in !== void 0) {
    if (typeof data.expires_in !== "number" && !(typeof data.expires_in === "string" && /^\d+$/.test(data.expires_in)))
      throw new EventbriteError("INVALID_OAUTH_RESPONSE");
    const seconds = Number(data.expires_in);
    if (!Number.isSafeInteger(seconds) || seconds < 0)
      throw new EventbriteError("INVALID_OAUTH_RESPONSE");
    result.expires_in = seconds;
  }
  return result;
};

// src/index.ts
var createClient = (config = {}) => {
  const request = createRequest(config);
  const api = new BaseApi(request);
  const events = new EventsApi(api);
  return {
    request,
    users: new UserApi(api),
    organizations: new OrganizationsApi(api),
    event: events,
    events,
    subcategories: new SubcategoriesApi(api),
    members: new MembersApi(api),
    roles: new RolesApi(api),
    attendees: new AttendeesApi(api),
    orders: new OrdersApi(api),
    venues: new VenuesApi(api),
    categories: new CategoriesApi(api),
    formats: new FormatsApi(api),
    discounts: new DiscountsApi(api),
    webhooks: new WebhooksApi(api),
    media: media(request, config),
    ticketClasses: new TicketClassesApi(api),
    ticketGroups: new TicketGroupsApi(api),
    ticketBuyerSettings: new TicketBuyerSettingsApi(api),
    inventoryTiers: new InventoryTiersApi(api),
    capacity: new CapacityApi(api),
    seatMaps: new SeatMapsApi(api),
    questions: new QuestionsApi(api),
    defaultQuestions: new DefaultQuestionsApi(api),
    displaySettings: new DisplaySettingsApi(api),
    structuredContent: new StructuredContentApi(api),
    textOverrides: new TextOverridesApi(api),
    pricing: new PricingApi(api),
    reports: new ReportsApi(api)
  };
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  EventbriteError,
  createClient,
  createOAuth,
  isEventbriteFailure,
  keys,
  unwrapEventbritePageResult,
  unwrapEventbriteResult
});
//# sourceMappingURL=index.cjs.map