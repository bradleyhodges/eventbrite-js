import { CodeBlock, Pre } from "fumadocs-ui/components/codeblock";
import defaultMdxComponents from "fumadocs-ui/mdx";
import { FieldTable } from "./field-table";

export { FieldTable };

import { cn } from "cn";
import type { MDXComponents } from "mdx/types";
import type { ComponentProps, ReactElement, ReactNode } from "react";
import {
    type JsonHighlightToken,
    tokenizeJsonForHighlight,
} from "@/lib/json-highlight";
import type { Field } from "@/lib/reference-types";
import { MultiPackageManager } from "./package-manager-install";

type Children = { children?: ReactNode };

interface ReferenceHeaderProps extends Children {
    title: string;
    method?: string;
    hideTitle?: boolean;
    path?: string;
    sdk?: string;
}

/**
 * Register the same rendering rules for guides and SDK reference pages.
 * Fumadocs owns heading IDs, syntax highlighting and code block copy actions.
 *
 * @param components - Page-specific overrides such as relative links.
 *
 * @returns The component map consumed by compiled MDX.
 */
export const getMDXComponents = (components?: MDXComponents) =>
    ({
        ...defaultMdxComponents,
        CodeRail,
        FieldTable,
        MethodTable,
        ServiceTable,
        TypeShape,
        ExampleResponse,
        RequiredHeaders,
        ReferenceGrid,
        ReferenceHeader,
        MultiPackageManager,
        Note,
        ImportantNote,
        CautionNote,
        pre: ({ ref: _ref, ...props }: ComponentProps<"pre">) => (
            <CodeBlock
                {...props}
                viewportProps={{
                    role: "group",
                    "aria-label": props.title ?? "Code example",
                    className: "code-viewport",
                }}
            >
                <Pre>{props.children}</Pre>
            </CodeBlock>
        ),
        ...components,
    }) satisfies MDXComponents;

declare global {
    type MDXProvidedComponents = ReturnType<typeof getMDXComponents>;
}

type MethodRow = {
    description?: ReactNode;
    name: string;
    parameters: string;
    returns: string;
};

type ServiceRow = {
    methods: string;
    service: string;
};

const jsonTokenClassName: Record<JsonHighlightToken["kind"], string> = {
    boolean: "text-violet-600! dark:text-violet-300!",
    key: "text-sky-700! dark:text-sky-300!",
    null: "text-rose-600! dark:text-rose-300!",
    number: "text-amber-700! dark:text-amber-300!",
    plain: "",
    punctuation: "text-fd-muted-foreground/80!",
    string: "text-emerald-700! dark:text-emerald-300!",
};

const slugify = (text: string): string => {
    return text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
};

/** Keep the request and response together in the sticky column on wide screens. */
export const ReferenceGrid = ({ children }: Children): ReactElement => (
    <div className="not-prose mx-auto my-12 grid w-full gap-8 *:min-w-0 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:items-start xl:gap-12 xl:[&:has(section[data-hide-title=true])>aside]:-mt-12">
        {children}
    </div>
);

const MethodBadge = ({ method }: { method: string }): ReactElement => {
    const normalized = method.toUpperCase();

    return (
        <span
            data-method={normalized}
            className={cn(
                "inline-flex h-6.5 shrink-0 items-center rounded px-1.75 font-bold font-mono text-sm uppercase leading-none tracking-wide",
                normalized === "GET" &&
                    "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80 ring-inset dark:bg-emerald-950/30 dark:text-emerald-400 dark:ring-emerald-800/60",
                normalized === "POST" &&
                    "bg-blue-50 text-blue-700 ring-1 ring-blue-200/80 ring-inset dark:bg-blue-950/30 dark:text-blue-400 dark:ring-blue-800/60",
                normalized === "PATCH" &&
                    "bg-amber-50 text-amber-700 ring-1 ring-amber-200/80 ring-inset dark:bg-amber-950/30 dark:text-amber-400 dark:ring-amber-800/60",
                normalized === "PUT" &&
                    "bg-violet-50 text-violet-700 ring-1 ring-violet-200/80 ring-inset dark:bg-violet-950/30 dark:text-violet-400 dark:ring-violet-800/60",
                normalized === "DELETE" &&
                    "bg-red-50 text-red-700 ring-1 ring-red-200/80 ring-inset dark:bg-red-950/30 dark:text-red-400 dark:ring-red-800/60",
            )}
        >
            {normalized}
        </span>
    );
};

/** The preceding Markdown heading owns the operation's link and table of contents entry. */
export const ReferenceHeader = ({
    children,
    method,
    path,
    sdk,
    title,
    hideTitle = false,
}: ReferenceHeaderProps): ReactElement => {
    return (
        <section
            id={hideTitle ? undefined : slugify(title)}
            className={cn(
                "not-prose mb-7 scroll-mt-24",
                hideTitle && "-mt-12 [&>aside+*]:-mt-12",
            )}
            {...(hideTitle && { "data-hide-title": true })}
        >
            <div className="mb-3 flex flex-wrap items-center gap-2.5">
                {method ? <MethodBadge method={method} /> : null}
                {hideTitle ? null : (
                    <h2 className="m-0 font-bold text-2xl text-fd-foreground leading-snug tracking-tight">
                        {title}
                    </h2>
                )}
            </div>

            {(path ?? sdk) ? (
                <div className="reference-signatures mb-4 flex flex-wrap gap-2">
                    {path ? (
                        <code className="inline-flex min-w-0 max-w-full items-center rounded-md border border-fd-border bg-fd-muted/60 px-3 py-1.75 font-mono text-[12.5px] text-fd-muted-foreground leading-none">
                            {path}
                        </code>
                    ) : null}
                    {sdk ? (
                        <code className="inline-flex min-w-0 max-w-full items-center rounded-md border border-fd-border bg-fd-muted/60 px-3 py-1.75 font-mono text-[12.5px] text-fd-muted-foreground leading-none">
                            {sdk}
                        </code>
                    ) : null}
                </div>
            ) : null}

            {children ? (
                <div className="m-0 max-w-150 text-[15px] text-fd-muted-foreground leading-[1.75]">
                    {children}
                </div>
            ) : null}
        </section>
    );
};

export const CodeRail = ({ children }: Children): ReactElement => (
    <aside
        aria-label="Code examples"
        className="peer/code-rail reference-code-rail not-prose space-y-4 xl:sticky xl:top-20 xl:self-start [&_figure]:my-0 [&_pre]:max-h-[min(72vh,720px)] [&_pre]:text-[13px]"
    >
        {children}
    </aside>
);
const Note = ({ children }: Children): ReactElement => {
    return (
        <div className="mb-4 border-l-4 border-l-blue-700 px-4 pt-1.5 pb-3 pl-5">
            <p className="m-0! flex flex-row items-center font-semibold text-blue-700">
                <svg
                    data-component="Octicon"
                    className="mr-2 size-4"
                    viewBox="0 0 16 16"
                    version="1.1"
                    width="16"
                    height="16"
                    aria-hidden="true"
                    fill="currentColor"
                >
                    <path d="M0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8Zm8-6.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM6.5 7.75A.75.75 0 0 1 7.25 7h1a.75.75 0 0 1 .75.75v2.75h.25a.75.75 0 0 1 0 1.5h-2a.75.75 0 0 1 0-1.5h.25v-2h-.25a.75.75 0 0 1-.75-.75ZM8 6a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z"></path>
                </svg>
                Note
            </p>

            <div className="block! [&_p]:block! m-0! mt-1! space-y-1.5! text-fd-muted-foreground text-sm leading-normal [&_p]:m-0">
                <div>{children}</div>
            </div>
        </div>
    );
};

export const ImportantNote = ({ children }: Children): ReactElement => {
    return (
        <div className="mb-4 border-l-4 border-l-purple-700 px-4 pt-1.5 pb-3 pl-5">
            <p className="m-0! flex flex-row items-center font-semibold text-purple-700">
                <svg
                    data-component="Octicon"
                    className="mr-2 size-4"
                    viewBox="0 0 16 16"
                    version="1.1"
                    width="16"
                    height="16"
                    aria-hidden="true"
                    fill="currentColor"
                >
                    <path d="M0 1.75C0 .784.784 0 1.75 0h12.5C15.216 0 16 .784 16 1.75v9.5A1.75 1.75 0 0 1 14.25 13H8.06l-2.573 2.573A1.458 1.458 0 0 1 3 14.543V13H1.75A1.75 1.75 0 0 1 0 11.25Zm1.75-.25a.25.25 0 0 0-.25.25v9.5c0 .138.112.25.25.25h2a.75.75 0 0 1 .75.75v2.19l2.72-2.72a.749.749 0 0 1 .53-.22h6.5a.25.25 0 0 0 .25-.25v-9.5a.25.25 0 0 0-.25-.25Zm7 2.25v2.5a.75.75 0 0 1-1.5 0v-2.5a.75.75 0 0 1 1.5 0ZM9 9a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z"></path>
                </svg>
                Important
            </p>

            <div className="block! [&_p]:block! m-0! mt-1! space-y-4! text-fd-muted-foreground text-sm leading-normal [&_p]:m-0!">
                <div>{children}</div>
            </div>
        </div>
    );
};

const CautionNote = ({ children }: Children): ReactElement => {
    return (
        <div className="mb-4 border-l-4 border-l-[#d1242f] px-4 pt-1.5 pb-3 pl-5">
            <p className="m-0! flex flex-row items-center font-semibold text-[#d1242f]">
                <svg
                    data-component="Octicon"
                    className="mr-2 size-4"
                    viewBox="0 0 16 16"
                    version="1.1"
                    width="16"
                    height="16"
                    aria-hidden="true"
                    fill="currentColor"
                >
                    <path d="M4.47.22A.749.749 0 0 1 5 0h6c.199 0 .389.079.53.22l4.25 4.25c.141.14.22.331.22.53v6a.749.749 0 0 1-.22.53l-4.25 4.25A.749.749 0 0 1 11 16H5a.749.749 0 0 1-.53-.22L.22 11.53A.749.749 0 0 1 0 11V5c0-.199.079-.389.22-.53Zm.84 1.28L1.5 5.31v5.38l3.81 3.81h5.38l3.81-3.81V5.31L10.69 1.5ZM8 4a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 8 4Zm0 8a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z"></path>
                </svg>
                Caution
            </p>

            <div className="block! [&_p]:block! m-0! mt-1! space-y-4! text-fd-muted-foreground text-sm leading-normal [&_p]:m-0!">
                <div>{children}</div>
            </div>
        </div>
    );
};

/** Highlight the exact synthetic response for this call, including explicit nulls. */
const ExampleResponse = ({
    json,
    title = "Example response",
}: {
    json: string;
    title?: string;
}): ReactElement => {
    const tokens = tokenizeJsonForHighlight(json);
    let tokenOffset = 0;

    return (
        <figure className="example-response shiki not-prose relative my-4 overflow-hidden rounded-xl border border-gray-200! bg-white! text-sm shadow-sm dark:border-gray-900! dark:bg-black!">
            <div className="flex h-9.5 items-center gap-2 border-fd-border border-b bg-inherit! px-4 py-2 font-semibold! text-[#737373]! text-sm! uppercase tracking-normal! dark:text-fd-muted-foreground">
                <div className="[&_svg]:size-3.5">
                    <svg aria-hidden="true" viewBox="0 0 24 24">
                        <path
                            d="M 6,1 C 4.354992,1 3,2.354992 3,4 v 16 c 0,1.645008 1.354992,3 3,3 h 12 c 1.645008,0 3,-1.354992 3,-3 V 8 7 A 1.0001,1.0001 0 0 0 20.707031,6.2929687 l -5,-5 A 1.0001,1.0001 0 0 0 15,1 h -1 z m 0,2 h 7 v 3 c 0,1.645008 1.354992,3 3,3 h 3 v 11 c 0,0.564129 -0.435871,1 -1,1 H 6 C 5.4358712,21 5,20.564129 5,20 V 4 C 5,3.4358712 5.4358712,3 6,3 Z M 15,3.4140625 18.585937,7 H 16 C 15.435871,7 15,6.5641288 15,6 Z"
                            fill="currentColor"
                        ></path>
                    </svg>
                </div>
                <figcaption className="flex-1 truncate">{title}</figcaption>
            </div>

            <div className="response-content">
                <CodeBlock
                    className="m-0! rounded-none! border-0! shadow-none!"
                    viewportProps={{
                        role: "group",
                        "aria-label": title,
                        className: "code-viewport",
                    }}
                >
                    <pre>
                        <code>
                            {tokens.map((token) => {
                                const key = `${tokenOffset}:${token.text}`;
                                tokenOffset += token.text.length;

                                return (
                                    <span
                                        className={
                                            jsonTokenClassName[token.kind]
                                        }
                                        key={key}
                                    >
                                        {token.text}
                                    </span>
                                );
                            })}
                        </code>
                    </pre>
                </CodeBlock>
            </div>
        </figure>
    );
};

/** Keep individual model anchors out of the section-level page outline. */
const TypeShape = ({
    typeName,
    description,
    fields,
}: {
    typeName: string;
    description: string;
    fields: Field[];
}): ReactElement => {
    return (
        <section
            id={slugify(typeName)}
            className="not-prose my-10 scroll-mt-24"
        >
            <h2 className="mb-2 font-bold text-2xl text-fd-foreground leading-snug tracking-tight">
                {typeName}
            </h2>
            <p className="m-0 max-w-170 text-[15px] text-fd-muted-foreground leading-[1.75]">
                {description}
            </p>
            <FieldTable title="Fields" fields={fields} />
        </section>
    );
};

const RequiredHeaders = ({
    auth = true,
    json = false,
}: {
    auth?: boolean;
    json?: boolean;
}): ReactElement | null => {
    const fields: Field[] = [];

    if (auth) {
        fields.push({
            name: "Authorization",
            type: "Bearer token",
            required: true,
            description: "Eventbrite private token or OAuth access token.",
        });
    }

    if (json) {
        fields.push({
            name: "Content-Type",
            type: "application/json",
            required: true,
            description: "Required when sending a JSON request body.",
        });
    }

    if (!fields.length) {
        return null;
    }

    return <FieldTable title="Request headers" fields={fields} />;
};

const MethodTable = ({
    rows,
    title = "Methods",
}: {
    rows: MethodRow[];
    title?: string;
}): ReactElement => {
    return (
        <section className="not-prose my-8">
            {title ? (
                <div className="mb-3">
                    <span className="font-semibold text-[11px] text-fd-muted-foreground uppercase tracking-widest">
                        {title}
                    </span>
                </div>
            ) : null}
            <div className="divide-y divide-fd-border overflow-hidden rounded-lg border border-fd-border">
                {rows.map((row) => (
                    <div key={row.name} className="px-4 py-3.5">
                        <div className="flex flex-wrap items-start gap-x-5 gap-y-1.5">
                            <code className="shrink-0 font-mono font-semibold text-[13.5px] text-fd-foreground">
                                {row.name}
                            </code>
                            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[12px] text-fd-muted-foreground/80">
                                <span className="truncate">
                                    {row.parameters}
                                </span>
                                <span className="select-none text-fd-muted-foreground/40">
                                    →
                                </span>
                                <span className="truncate">{row.returns}</span>
                            </div>
                        </div>
                        {row.description ? (
                            <p className="mt-1.5 text-[13px] text-fd-muted-foreground leading-relaxed">
                                {row.description}
                            </p>
                        ) : null}
                    </div>
                ))}
            </div>
        </section>
    );
};

const ServiceTable = ({ rows }: { rows: ServiceRow[] }): ReactElement => {
    return (
        <section className="not-prose my-8">
            <div className="mb-3">
                <span className="font-semibold text-[11px] text-fd-muted-foreground uppercase tracking-widest">
                    Service Surface
                </span>
            </div>
            <div className="divide-y divide-fd-border overflow-hidden rounded-lg border border-fd-border">
                {rows.map((row) => (
                    <div
                        key={row.service}
                        className="flex flex-wrap items-start gap-x-6 gap-y-3 px-4 py-4"
                    >
                        <code className="min-w-40 shrink-0 font-mono font-semibold text-[13.5px] text-fd-foreground">
                            {row.service}
                        </code>
                        <div className="flex flex-wrap gap-1.5">
                            {row.methods.split(",").map((m) => (
                                <code
                                    key={`${row.service}-${m.trim()}`}
                                    className="rounded-md border border-fd-border bg-fd-muted/60 px-2 py-1 font-mono text-[11.5px] text-fd-muted-foreground"
                                >
                                    {m.trim()}
                                </code>
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        </section>
    );
};
