import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Field } from "@/lib/reference-types";
import * as codeGroups from "./code-group";
import {
    CodeRail,
    FieldTable,
    getMDXComponents,
    ImportantNote,
    ReferenceGrid,
    ReferenceHeader,
} from "./mdx";
import { MultiPackageManager } from "./package-manager-install";

describe("FieldTable", () => {
    it("opens the method input without expanding nested fields or changing dotted filters", () => {
        const html = renderToStaticMarkup(
            <FieldTable
                title="Input"
                fields={[
                    {
                        name: "params",
                        type: "object",
                        description: "Request parameters.",
                        children: [
                            {
                                name: "start_date.range_start",
                                type: "string",
                                description: "Earliest start time.",
                            },
                        ],
                    },
                ]}
            />,
        );
        expect(html).toMatch(/<details[^>]* open=""/);
        expect(html).toContain("Show child parameters");
        expect(html).toContain('data-copy-text="start_date.range_start"');
    });

    it.each([12, 13])(
        "only folds lists longer than twelve values (%i values)",
        (count) => {
            const values = Array.from(
                { length: count },
                (_, index) => `value_${index}`,
            );
            const html = renderToStaticMarkup(
                <FieldTable
                    fields={[
                        {
                            name: "type",
                            type: "string",
                            description: "Type.",
                            values,
                        },
                    ]}
                />,
            );

            expect(html.includes("<details")).toBe(count > 12);
            expect(html.match(/<li>/g)).toHaveLength(count);
        },
    );

    it("keeps long expansion lists in a disclosure with every authored value", () => {
        const values = Array.from(
            { length: 89 },
            (_, index) => `event.field_${index}`,
        );
        const html = renderToStaticMarkup(
            <FieldTable
                fields={[
                    {
                        name: "expand",
                        type: "string[]",
                        description: "Relationships.",
                        values,
                    },
                ]}
            />,
        );

        expect(html).toContain("<summary>Allowed values (89)</summary>");
        expect(html.match(/<li>/g)).toHaveLength(89);
        expect(html).toContain("event.field_88");
    });

    it("retains every field beyond the first 30 in a native disclosure", () => {
        const children: Field[] = Array.from({ length: 35 }, (_, index) => ({
            name: `field_${index + 1}`,
            type: "string | null",
            description: `Child field ${index + 1}.`,
        }));
        const html = renderToStaticMarkup(
            <FieldTable
                title="Returns"
                fields={[
                    {
                        name: "data",
                        type: "object",
                        description: "Response data.",
                        children,
                    },
                ]}
            />,
        );

        expect(html).toContain("<summary>Show 5 more</summary>");
        expect(html).toContain("Child field 35.");
        expect(html.match(/data-copy-text=/g)).toHaveLength(36);
    });

    it("preserves explicit metadata, literal dotted keys and deeply nested fields", () => {
        const html = renderToStaticMarkup(
            <FieldTable
                title="Input"
                fields={[
                    {
                        name: "start_date.range_start",
                        type: "string",
                        required: false,
                        description: "Start time.",
                    },
                    {
                        name: "input",
                        type: "EventInput",
                        typeHref: "/docs/sdk-reference/events#event-input",
                        required: true,
                        description: "Draft event.",
                        children: [
                            {
                                name: "start",
                                type: "EventTime",
                                description: "Local date and time.",
                                children: [
                                    {
                                        name: "timezone",
                                        type: "string",
                                        description: "Time zone.",
                                        defaultValue: "UTC",
                                        values: ["UTC", "Australia/Perth"],
                                    },
                                ],
                            },
                        ],
                    },
                ]}
            />,
        );

        expect(html).toContain('data-copy-text="start_date.range_start"');
        expect(html).not.toContain('data-copy-text="start_date"');
        expect(html).toContain('aria-label="Copy timezone"');
        expect(html).toContain(
            '<a href="/docs/sdk-reference/events#event-input">EventInput</a>',
        );
        expect(html).toContain("Australia/Perth");
        expect(html).toContain("Default <code>UTC</code>");
        expect(html.match(/<details/g)).toHaveLength(2);
        expect(html.match(/data-required=/g)).toHaveLength(2);
    });

    it("does not invent examples, type links, nested metadata or requiredness", () => {
        const html = renderToStaticMarkup(
            <FieldTable
                title="Returns"
                fields={[
                    {
                        name: "meta",
                        type: "{ page: number; limit: number; total: number } | null",
                        description: "Pagination metadata.",
                    },
                ]}
            />,
        );

        expect(html).toContain(
            "{ page: number; limit: number; total: number } | null",
        );
        expect(html).not.toContain("data-required");
        expect(html).not.toContain("<details");
        expect(html).not.toContain("<pre");
        expect(html).not.toContain("href=");
    });
});

describe("Reference pages", () => {
    it("keeps one copyable, preformatted JSON response with its own caption", () => {
        const ResponseExample = getMDXComponents().ExampleResponse;
        const json = JSON.stringify(
            { count: 0, error: null, data: ["Event"] },
            null,
            2,
        );
        const html = renderToStaticMarkup(<ResponseExample json={json} />);
        const body = html.match(/<code>([\s\S]+?)<\/code>/)?.[1];

        expect(html.match(/<pre\b/g)).toHaveLength(1);
        expect(html).toContain('aria-label="Response"');
        expect(body?.replace(/<[^>]*>/g, "").replaceAll("&quot;", '"')).toBe(
            json,
        );
    });

    it("links a single task heading and keeps both request tabs separate from the response", () => {
        const { ExampleResponse } = getMDXComponents();
        const html = renderToStaticMarkup(
            <ReferenceGrid>
                <div>
                    <ReferenceHeader
                        id="attendeeslist"
                        origin="sdk-reference"
                        title="Read attendees"
                        method="GET"
                        path="/v3/events/:event_id/attendees/"
                        sdk="eventbrite.attendees.list(params)"
                    >
                        <p>One page.</p>
                    </ReferenceHeader>
                </div>

                <CodeRail>
                    <pre title="Node.js">Explicit example</pre>

                    <pre title="cURL">curl --request GET</pre>

                    <ExampleResponse json="[]" />
                </CodeRail>
            </ReferenceGrid>,
        );
        expect(html.match(/<h2\b/g)).toHaveLength(1);
        expect(html).toContain('id="attendeeslist"');
        expect(html).toContain('href="#attendeeslist">Read attendees</a>');
        expect(html).toContain("Copy Anchor Link");
        expect(html.replace(/<[^>]+>/g, "")).toContain(
            "eventbrite.attendees.list(params)",
        );
        expect(html).toContain('data-code-type="input"');
        expect(html).toContain('data-code-type="output"');
        expect(html.match(/role="tab"/g)).toHaveLength(3);
        expect(html).toMatch(/>Node\.js<.*>cURL<.*>Response</);
        expect(html.match(/Explicit example/g)).toHaveLength(1);
        expect(html).not.toMatch(/<button\b[^>]*>\s*<button\b/);
    });

    it("keeps the HTTP path in the API signature and omits signatures for plain headers", () => {
        const html = renderToStaticMarkup(
            <ReferenceHeader
                id="attendees-list-event"
                origin="api-reference"
                title="Read attendees"
                method="GET"
                path="/v3/events/:event_id/attendees/"
            />,
        );
        const helper = renderToStaticMarkup(
            <ReferenceHeader title="Read every page" />,
        );
        expect(html).toContain('data-method="GET"');
        expect(html.replace(/<[^>]+>/g, "")).toContain(
            "/v3/events/:event_id/attendees",
        );
        expect(html.match(/data-slot="path-parameter"/g)).toHaveLength(1);
        expect(html).toMatch(
            />\/<\/span><span data-slot="path-parameter"[^>]*>:event_id<\/span>/,
        );
        expect(helper).toContain("Read every page");
        expect(helper).not.toContain("reference-signatures");
    });

    it("preserves highlighted JSON, titles and accessible copy controls", () => {
        const Code = getMDXComponents().pre;
        const html = renderToStaticMarkup(
            <Code title="Response">
                <code>
                    <span className="line">
                        {'{"data":null,"count":0,"active":false}'}
                    </span>
                </code>
            </Code>,
        );

        expect(html).toContain('aria-label="Response"');
        expect(html).toContain('class="line"');
        expect(html).toContain(
            "{&quot;data&quot;:null,&quot;count&quot;:0,&quot;active&quot;:false}",
        );
        expect(html).toContain("Copy Text");
    });

    it("allows MDX paragraphs inside a callout without nesting paragraph tags", () => {
        const html = renderToStaticMarkup(
            <ImportantNote>
                <p>Store the token securely.</p>
            </ImportantNote>,
        );

        expect(html).toContain("<div><p>Store the token securely.</p></div>");
    });
});

describe("Install tabs", () => {
    it("starts with pnpm and shares one copy button across the four panels", () => {
        const html = renderToStaticMarkup(
            <MultiPackageManager packageName="@bradleyhodges/eventbrite-js" />,
        );

        expect(html).toContain('data-slot="code-group-container"');
        expect(html).toMatch(/role="tablist"[^>]*aria-label="Package manager"/);
        expect(html.match(/data-testid="copy-code-button"/g)).toHaveLength(1);
        expect(html.match(/role="tab"/g)).toHaveLength(4);
        expect(html.match(/role="tabpanel"/g)).toHaveLength(4);
        expect(html.match(/aria-selected="true"/g)).toHaveLength(1);
        expect(html.match(/role="tabpanel"[^>]*inert=""/g)).toHaveLength(3);
        expect(html.match(/<code>(.*?)<\/code>/)?.[1]).toBe(
            "pnpm add @bradleyhodges/eventbrite-js",
        );
    });

    it.each([false, true])(
        "keeps displayed commands and copy values identical with isDev=%s",
        (isDev: boolean) => {
            using group = vi.spyOn(codeGroups, "CodeGroup");
            const html = renderToStaticMarkup(
                <MultiPackageManager
                    packageName=" example "
                    isDev={isDev}
                    highlight={isDev}
                />,
            );
            const argument = isDev ? "-D example" : "example";
            const commands = {
                pnpm: `pnpm add ${argument}`,
                npm: `npm install ${argument}`,
                yarn: `yarn add ${argument}`,
                bun: `bun add ${argument}`,
            };
            const displayed = Array.from(
                html.matchAll(/<code>(.*?)<\/code>/gs),
                ([, code]) => code.replace(/<[^>]+>/g, ""),
            );

            expect(displayed).toEqual(Object.values(commands));
            expect(group.mock.calls[0]?.[0].copyTexts).toEqual(commands);
        },
    );
});
