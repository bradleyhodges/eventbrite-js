import { CodeBlock, Pre } from "fumadocs-ui/components/codeblock";
import defaultMdxComponents from "fumadocs-ui/mdx";
import {
    ClipboardIcon,
    InfoIcon,
    MessageSquareWarningIcon,
    OctagonAlertIcon,
} from "lucide-react";
import type { MDXComponents } from "mdx/types";
import type { ComponentProps, ReactElement, ReactNode } from "react";
import { type Field, splitChildFields } from "@/lib/reference-types";
import { CopyScope } from "./copy-text-inline";
import { MultiPackageManager } from "./package-manager-install";
import { cn } from "cn";

type Children = { children?: ReactNode };

const VISIBLE_VALUES = 12;

interface ReferenceHeaderProps extends Children {
    title: string;
    method?: string;
    hideTitle?: boolean;
    path?: string;
    sdk?: string;
}

interface FieldTableProps {
    title?: string;
    fields: readonly Field[];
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

/** Keep authored examples beside their operation without inspecting or cloning MDX children. */
export const ReferenceGrid = ({ children }: Children): ReactElement => (
    <div className="reference-block not-prose">
        <div className="reference-grid">{children}</div>
    </div>
);

function MethodBadge({ method }: { method: string }) {
    const normalized = method.toUpperCase();

    return (
        <span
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
}

/** The preceding Markdown heading owns the operation's link and table of contents entry. */
export function ReferenceHeader({
    children,
    method,
    path,
    sdk,
    title,
    hideTitle = false,
}: {
    children?: ReactNode;
    method?: string;
    path?: string;
    sdk?: string;
    title: string;
    hideTitle?: boolean;
}) {
    const id = slugify(title);

    return (
        <section
            id={id}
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
                <div className="mb-4 flex flex-wrap gap-2">
                    {path ? (
                        <code className="inline-flex items-center rounded-md border border-fd-border bg-fd-muted/60 px-3 py-1.75 font-mono text-[12.5px] text-fd-muted-foreground leading-none">
                            {path}
                        </code>
                    ) : null}
                    {sdk ? (
                        <code className="inline-flex items-center rounded-md border border-fd-border bg-fd-muted/60 px-3 py-1.75 font-mono text-[12.5px] text-fd-muted-foreground leading-none">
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
}

/** Keep each operation's authored request and response examples in source order. */
export const CodeRail = ({ children }: Children): ReactElement => (
    <aside className="reference-code-rail not-prose" aria-label="Code examples">
        {children}
    </aside>
);

/**
 * Render explicit MDX fields, preserving dotted names, types and nested scopes.
 *
 * @param props - Section heading and the fields in author-defined order.
 *
 * @returns A definition list with native disclosures for child fields.
 */
export const FieldTable = ({
    fields,
    title = "Parameters",
}: FieldTableProps): ReactElement => (
    <section className="reference-fields not-prose">
        {title && <h3 className="mb-3 text-lg font-bold">{title}</h3>}

        <CopyScope>
            <FieldRows fields={fields} />
        </CopyScope>
    </section>
);

/** Render values and requiredness only where the author provided them. */
const FieldRows = ({
    fields,
}: Pick<FieldTableProps, "fields">): ReactElement => (
    <dl className="field-list">
        {fields.map((field) => (
            <div className="field-row" key={field.name}>
                <dt>
                    <button
                        type="button"
                        className="field-copy"
                        data-copy-text={field.name}
                        aria-label={`Copy ${field.name}`}
                    >
                        <code>{field.name}</code>

                        <ClipboardIcon
                            className="size-3.5 shrink-0"
                            aria-hidden="true"
                        />
                    </button>

                    <code className="field-type">
                        {field.typeHref ? (
                            <a href={field.typeHref}>{field.type}</a>
                        ) : (
                            field.type
                        )}
                    </code>

                    {field.required !== undefined && (
                        <span
                            className="field-presence"
                            data-required={field.required}
                        >
                            {field.required ? "Required" : "Optional"}
                        </span>
                    )}
                </dt>

                <dd>
                    {field.description && <p>{field.description}</p>}

                    {field.defaultValue !== undefined && (
                        <p className="field-default">
                            Default <code>{field.defaultValue || '""'}</code>
                        </p>
                    )}

                    {field.values && field.values.length > 0 && (
                        <FieldValues values={field.values} />
                    )}

                    {field.children && field.children.length > 0 && (
                        <ChildFields
                            name={field.name}
                            fields={field.children}
                        />
                    )}
                </dd>
            </div>
        ))}
    </dl>
);

/** Keep long expansion lists from pushing examples several screens below the operation. */
const FieldValues = ({
    values,
}: {
    values: readonly string[];
}): ReactElement => {
    const list = (
        <ul aria-label="Allowed values" className="field-values">
            {values.map((value) => (
                <li key={value}>
                    <code>{value || '""'}</code>
                </li>
            ))}
        </ul>
    );
    if (values.length <= VISIBLE_VALUES) return list;

    return (
        <details className="field-children">
            <summary>Allowed values ({values.length})</summary>

            {list}
        </details>
    );
};

/** Keep large child sets reachable by keyboard, screen readers and in-page search. */
const ChildFields = ({
    name,
    fields,
}: {
    name: string;
    fields: readonly Field[];
}): ReactElement => {
    const { visible, remaining } = splitChildFields(fields);

    return (
        <details className="field-children">
            <summary>
                {name} fields ({fields.length})
            </summary>

            <FieldRows fields={visible} />

            {remaining.length > 0 && (
                <details>
                    <summary>Show {remaining.length} more</summary>

                    <FieldRows fields={remaining} />
                </details>
            )}
        </details>
    );
};

const NOTICES = {
    Note: InfoIcon,
    Important: MessageSquareWarningIcon,
    Caution: OctagonAlertIcon,
};

/** Use a flow container for MDX paragraphs, links and multi-line examples. */
const Notice = ({
    kind,
    children,
}: Children & { kind: keyof typeof NOTICES }): ReactElement => {
    const Icon = NOTICES[kind];
    return (
        <aside className="reference-note" data-kind={kind}>
            <strong>
                <Icon className="size-4" aria-hidden="true" />

                {kind}
            </strong>

            <div>{children}</div>
        </aside>
    );
};

const Note = ({ children }: Children): ReactElement => (
    <Notice kind="Note">{children}</Notice>
);

export const ImportantNote = ({ children }: Children): ReactElement => (
    <Notice kind="Important">{children}</Notice>
);

const CautionNote = ({ children }: Children): ReactElement => (
    <Notice kind="Caution">{children}</Notice>
);

function slugify(text: string): string {
    return text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
}