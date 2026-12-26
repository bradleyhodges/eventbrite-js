import assert from "node:assert/strict";
import { test } from "node:test";
import { ROUTES, type Route } from "../scripts/docs/examples";
import { generateOpenApi } from "../scripts/docs/openapi";
import { createClient, type OrganizationReportOptions } from "../src";

const API_ROOT = "https://www.eventbriteapi.com/v3";

/**
 * Run a single synthetic example against the real client and a local Fetch implementation.
 *
 * @param route - The expected URL, JSON payload, operation and native response.
 *
 * @returns A promise that resolves when the request and service result both match.
 */
const checkRoute = async (route: Route): Promise<void> => {
    // Some examples reuse input objects in the expected payload. Snapshot before a service can mutate them
    const body = structuredClone(route.body);
    const response = structuredClone(route.response);
    const requests: Request[] = [];
    const client = createClient({
        token: "offline-route-example",
        fetch: async (
            input: RequestInfo | URL,
            init?: RequestInit,
        ): Promise<Response> => {
            // Record the request outside the assertion path so a caught error cannot conceal drift
            requests.push(new Request(input, init));
            if (response === null)
                return new Response(null, {
                    status: route.target.endsWith("/ticket_groups/")
                        ? 204
                        : 200,
                });
            return Response.json(response);
        },
    });

    const result = await route.invoke(client);
    assert.equal(result.error, null);
    assert.equal(requests.length, 1);
    const [request] = requests;
    assert.ok(request);
    const [verb, target] = route.target.split(" ");
    assert.equal(request.method, verb);
    assert.equal(
        request.headers.get("authorization"),
        "Bearer offline-route-example",
    );
    assert.equal(request.redirect, "manual");

    // Query order is immaterial, but the origin, exact path, values and duplicate keys matter
    const expected = new URL(`${API_ROOT}${target}`);
    const actual = new URL(request.url);
    actual.searchParams.sort();
    expected.searchParams.sort();
    assert.equal(actual.href, expected.href);
    if (body) {
        assert.match(
            request.headers.get("content-type") ?? "",
            /^application\/json\b/,
        );
        assert.deepEqual(await request.json(), body);
    } else assert.equal(request.body, null);

    // A report's nested data and the native mutation envelopes must survive intact
    assert.deepEqual(Object.keys(result).sort(), [
        "count",
        "data",
        "error",
        "meta",
    ]);
    if (!route.collection) {
        assert.deepEqual(result.data, response);
        assert.equal(result.count, null);
        assert.equal(result.meta, null);
        return;
    }
    assert.ok(response);
    assert.deepEqual(result.data, Reflect.get(response, route.collection));
    const knownTotal =
        route.collection !== "roles" && route.collection !== "seatmaps";
    assert.equal(result.count, knownTotal ? 1 : null);
    assert.ok(
        result.meta &&
            typeof result.meta === "object" &&
            "total" in result.meta,
    );
    assert.equal(result.meta.total, result.count);
};

// The source line distinguishes all three inventory writes that share a method and path
for (const route of ROUTES)
    test(`${route.target} (Blueprint ${route.source[1]})`, () =>
        checkRoute(route));

test("the OpenAPI document covers every active HTTP operation and scoped variant", async () => {
    const spec = await generateOpenApi();
    const operations = Object.values(spec.paths).flatMap((path) =>
        Object.values(path),
    );
    const ids = operations.map((operation) => operation.operationId);
    assert.equal(operations.length, 92);
    assert.equal(new Set(ids).size, 92);
    assert.equal(ROUTES.length, 94);
    const lines = operations.flatMap((operation) =>
        operation["x-blueprint"].map((action) => action.line),
    );
    assert.equal(lines.length, 94);
    assert.equal(new Set(lines).size, 94);
    assert.deepEqual(
        new Set(lines),
        new Set(ROUTES.map((route) => route.source[1])),
    );
    for (const [verb, count] of Object.entries({
        get: 54,
        post: 31,
        delete: 7,
    }))
        assert.equal(
            Object.values(spec.paths).filter((path) => path[verb]).length,
            count,
        );
    assert.equal(spec.paths["/events/search/"], undefined);
    assert.equal(spec.paths["/webhooks/"], undefined);
    assert.equal(
        spec.paths["/media/upload/"]?.get?.["x-retry-eligible"],
        false,
    );
    assert.equal(
        spec.paths["/events/{event_id}/"]?.get?.["x-retry-eligible"],
        true,
    );
    assert.equal(
        spec.paths["/events/{event_id}/"]?.delete?.["x-retry-eligible"],
        false,
    );

    // Shared SDK methods must retain the filters and pagination rules for each route
    const parameters = (id: string): string[] => {
        const operation = operations.find(
            (candidate) => candidate.operationId === id,
        );
        assert.ok(operation, id);
        return operation.parameters.map((item) => item.name);
    };
    for (const kind of ["sales", "attendees"]) {
        const route =
            spec.paths[`/organizations/{organization_id}/reports/${kind}/`]
                ?.get;
        assert.ok(route);
        assert.equal(route.operationId, `reports.${kind}.organization`);
        assert.deepEqual(
            route.parameters
                .filter((p) => p.required)
                .map((p) => [p.in, p.name]),
            [
                ["path", "organization_id"],
                ["query", "event_ids"],
            ],
        );
        assert.equal(spec.paths[`/reports/${kind}/`], undefined);
    }
    assert.equal(
        spec.components.schemas.OrganizationSalesTotals?.properties?.gross
            ?.type,
        "string",
    );
    for (const model of ["Team", "TeamInput", "Balance", "SalesTotals"])
        assert.equal(spec.components.schemas[model], undefined);
    assert.ok(
        Object.keys(spec.paths).every(
            (path) => !/\/(teams|balance)\//.test(path),
        ),
    );
    assert.ok(parameters("attendees.list.event").includes("changed_since"));
    assert.ok(parameters("attendees.list.event").includes("last_item_seen"));
    assert.ok(!parameters("attendees.list.event").includes("page_size"));
    assert.ok(
        !parameters("attendees.list.organization").includes("last_item_seen"),
    );
    assert.ok(parameters("events.list.organization").includes("page_size"));
    assert.ok(!parameters("events.list.venue").includes("page_size"));
    assert.ok(parameters("discounts.list").includes("page_size"));
    const scope = spec.paths[
        "/organizations/{organization_id}/discounts/"
    ]?.get?.parameters.find((item) => item.name === "scope");
    assert.equal(scope?.required, true);
    assert.deepEqual(
        new Set(scope?.schema.enum),
        new Set(["event", "user", "multi_events"]),
    );

    // Check the HTTP representation independently of the sample TypeScript snippets
    const attendees = spec.paths["/events/{event_id}/attendees/"]?.get;
    const page =
        attendees?.responses["200"]?.content?.["application/json"]?.schema;
    assert.equal(page?.properties?.attendees?.type, "array");
    assert.equal(
        page?.properties?.pagination?.$ref,
        "#/components/schemas/Pagination",
    );
    assert.equal(page?.properties?.meta, undefined);
    assert.equal(page?.properties?.data, undefined);
    const category =
        spec.paths["/categories/{id}/"]?.get?.responses["200"]?.content?.[
            "application/json"
        ]?.schema;
    assert.equal(category?.$ref, "#/components/schemas/Category");
    const subcategory =
        spec.paths["/subcategories/{subcategory_id}/"]?.get?.responses["200"]
            ?.content?.["application/json"]?.schema;
    assert.equal(subcategory?.$ref, "#/components/schemas/Subcategory");
    const question =
        spec.paths["/events/{event_id}/canned_questions/{question_id}/"]?.get
            ?.responses["200"]?.content?.["application/json"]?.schema;
    assert.equal(question?.$ref, "#/components/schemas/DefaultQuestion");
    const price = spec.paths["/pricing/calculate_price_for_item/"]?.post;
    assert.equal(
        price?.responses["200"]?.content?.["application/json"]?.schema.$ref,
        "#/components/schemas/ItemPricing",
    );
    const overrides =
        spec.paths["/organizations/{organization_id}/text_overrides/"];
    assert.equal(
        overrides?.get?.parameters.find((p) => p.name === "locale")?.required,
        true,
    );
    assert.equal(
        overrides?.post?.responses["200"]?.content?.["application/json"]?.schema
            .$ref,
        "#/components/schemas/TextOverrides",
    );
    const expansion = spec.paths["/events/{event_id}/"]?.get?.parameters.find(
        (item) => item.name === "expand",
    );
    assert.ok(expansion?.schema.items?.enum?.includes("venue"));
    assert.ok(parameters("orders.get").includes("expand.attendee"));
    assert.ok(!parameters("orders.get").includes("expand.discount"));
    assert.ok(!parameters("roles.list").includes("page"));
    assert.ok(!parameters("seatMaps.list").includes("continuation"));
    assert.ok(parameters("ticketClasses.list").includes("category"));
    assert.ok(!parameters("ticketClasses.list").includes("hold_id"));
    assert.ok(parameters("ticketClasses.forSale").includes("hold_id"));
    assert.ok(!parameters("ticketClasses.forSale").includes("forSale"));
    assert.equal(spec["x-retired-routes"].length, 3);
    assert.ok(spec.components.schemas.Attendee?.properties?.checked_in);
    assert.ok(spec.components.schemas.AttendeeProfile?.properties?.first_name);
    assert.ok(spec.components.schemas.Event?.properties?.online_event);
    const body =
        spec.paths["/organizations/{organization_id}/events/"]?.post
            ?.requestBody;
    assert.equal(
        body?.content["application/json"]?.schema.properties?.event?.$ref,
        "#/components/schemas/EventInput",
    );
    const inventory = spec.paths["/events/{event_id}/inventory_tiers/"]?.post;
    assert.equal(inventory?.["x-sdk-methods"].length, 3);
    assert.equal(
        inventory?.requestBody?.content["application/json"]?.schema.anyOf
            ?.length,
        3,
    );
    assert.equal(
        spec.paths["/orders/{order_id}/refunds/"]?.post?.responses["200"]
            ?.content,
        undefined,
    );
    assert.ok(
        spec.paths[
            "/organizations/{organization_id}/events/{event_id}/ticket_classes/{ticket_class_id}/ticket_groups/"
        ]?.post?.responses["204"],
    );
});

test("organisation reports keep the account in the path and preserve empty and undated results", async () => {
    const requests: URL[] = [];
    const sales = {
        timezone: "Australia/Perth",
        event_ids: ["2", "3"],
        data: [],
        topic_totals: [],
        totals: {
            currency: "AUD",
            gross: "0.0",
            net: "0.0",
            quantity: 0,
            fees: "0.0",
        },
    };
    const totals = { num_orders: 1, num_attendees: 1 };
    const attendees = {
        timezone: null,
        event_ids: ["2"],
        data: [{ topics: [], totals }],
        topic_totals: [],
        totals,
    };
    const client = createClient({
        token: "offline-reports",
        fetch: async (url, init) => {
            const request = new URL(new Request(url, init).url);
            requests.push(request);
            return Response.json(
                request.pathname.endsWith("/sales/") ? sales : attendees,
            );
        },
    });
    const filter = JSON.stringify({ currencies: ["AUD"] });
    const result = await client.reports.sales({
        organization: "1",
        event_ids: ["2", "3"],
        filter_by: filter,
    });
    assert.equal(result.error, null);
    assert.deepEqual(result.data, sales);
    const gross: string | undefined = result.data.totals?.gross;
    assert.equal(gross, "0.0");
    const report = await client.reports.attendees({
        organization: "1",
        event_ids: "2",
        date_facet: "none",
    });
    assert.equal(report.error, null);
    assert.equal(report.data.data[0]?.date, undefined);
    assert.deepEqual(report.data, attendees);
    assert.deepEqual(
        requests.map((url) => [
            url.pathname,
            Object.fromEntries(url.searchParams),
        ]),
        [
            [
                "/v3/organizations/1/reports/sales/",
                { event_ids: "2,3", filter_by: filter },
            ],
            [
                "/v3/organizations/1/reports/attendees/",
                { event_ids: "2", date_facet: "none" },
            ],
        ],
    );
});

test("the client only exposes supported services", () => {
    const client = createClient({ token: "offline-services" });
    assert.ok(!("teams" in client));
    assert.ok(!("balance" in client));
});

test("invalid report scopes and denied access never fall back to another route", async () => {
    const requests: string[] = [];
    const client = createClient({
        token: "offline-reports",
        fetch: async (url, init) => {
            requests.push(new Request(url, init).url);
            return Response.json(
                { error: "NOT_AUTHORIZED", status_code: 403 },
                { status: 403 },
            );
        },
    });
    // Exercise untyped JavaScript calls as well as malformed path segments.
    for (const method of ["sales", "attendees"] as const) {
        for (const options of [
            { event_ids: ["2"] },
            ...[null, undefined, "", " ", "../other", "one/two"].map(
                (organization) => ({ organization, event_ids: ["2"] }),
            ),
        ]) {
            const result = await client.reports[method](
                options as OrganizationReportOptions,
            );
            assert.equal(result.error?.code, "VALIDATION_ERROR");
        }
    }
    for (const event_ids of [[], ["2", ""], " "]) {
        const result = await client.reports.attendees({
            organization: "1",
            event_ids,
        });
        assert.equal(result.error?.code, "INVALID_FILTER");
    }
    assert.equal(requests.length, 0);
    const result = await client.reports.sales({
        organization: "1",
        event_ids: ["2"],
    });
    assert.equal(result.error?.status, 403);
    assert.deepEqual(requests, [
        `${API_ROOT}/organizations/1/reports/sales/?event_ids=2`,
    ]);
});
