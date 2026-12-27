import { cn } from "cn";
import { CheckIcon, ClipboardIcon } from "lucide-react";
import type { ReactElement } from "react";
import { type Field, splitChildFields } from "@/lib/reference-types";
import { CopyScope } from "./copy-text-inline";

interface FieldTableProps {
    title?: string;
    fields: readonly Field[];
}

/** Render the input or response table in declaration order. Nested rows are explicit so dotted Eventbrite keys stay intact. */
export const FieldTable = ({
    title = "Parameters",
    fields,
}: FieldTableProps): ReactElement => (
    <section className="not-prose my-8" data-slot="field-table-root">
        {title && (
            <h3
                className="mb-3 flex flex-row items-center font-bold text-lg"
                data-slot="field-table-title"
            >
                {title}
            </h3>
        )}
        <CopyScope>
            <div
                className="divide-y divide-fd-border overflow-hidden rounded-lg border border-fd-border"
                data-slot="field-table-content"
            >
                <FieldRows fields={fields} title={title} />
            </div>
        </CopyScope>
    </section>
);

/** Open the list parameter object initially and defer overflow disclosures to nested groups. */
const FieldRows = ({
    fields,
    title,
    depth = 0,
}: Required<FieldTableProps> & { depth?: number }): ReactElement => {
    const { visible, remaining } = depth
        ? splitChildFields(fields)
        : { visible: fields, remaining: [] };
    const renderRow = (field: Field, index: number): ReactElement => {
        const autoExpand =
            depth === 0 &&
            index === 0 &&
            field.name === "params" &&
            title.toLowerCase().includes("input");
        return (
            <div
                key={field.name}
                className={cn(
                    "grid gap-x-8 gap-y-1 px-4 py-4",
                    depth > 0 && "bg-fd-muted/15 px-3 py-3",
                    !depth &&
                        title === "Response body fields" &&
                        "bg-fd-muted/60",
                )}
            >
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <button
                        type="button"
                        data-copy-text={field.name}
                        aria-label={`Copy ${field.name}`}
                        className="field-copy group inline-flex min-w-0 origin-left cursor-pointer items-center gap-0.5 transition-all focus:scale-95"
                    >
                        <code className="p-0! font-mono font-semibold text-[13.5px] text-fd-foreground leading-none">
                            {field.name}
                        </code>
                        <span className="flex w-0 items-center justify-center leading-none opacity-0 blur-sm transition-all group-hover:ml-0.5 group-hover:w-5 group-hover:text-blue-600 group-hover:opacity-100 group-hover:blur-none group-focus-visible:w-5 group-focus-visible:opacity-100 group-focus-visible:blur-none">
                            <ClipboardIcon
                                className="size-4 group-data-[copied]:hidden"
                                aria-hidden="true"
                            />
                            <CheckIcon
                                className="hidden size-3.5 text-green-600 group-data-[copied]:block"
                                aria-hidden="true"
                                strokeWidth={3}
                            />
                        </span>
                    </button>
                    <div className="field-type break-all font-bold text-[11.5px] text-fd-muted-foreground/80 leading-relaxed">
                        {field.typeHref ? (
                            <a href={field.typeHref}>{field.type}</a>
                        ) : (
                            field.type
                        )}
                    </div>
                    {field.required !== undefined && (
                        <span
                            data-required={field.required}
                            className={cn(
                                "rounded border px-1.5 py-0.75 font-semibold text-[10px] uppercase leading-none tracking-wide",
                                field.required
                                    ? "border-red-200/80 bg-red-50 text-red-600 dark:border-red-900/50 dark:bg-red-950/20 dark:text-red-400"
                                    : "border-fd-border text-fd-muted-foreground",
                            )}
                        >
                            {field.required ? "required" : "optional"}
                        </span>
                    )}
                </div>
                <div className="min-w-0 text-[14px] text-fd-muted-foreground leading-relaxed">
                    <div>{field.description}</div>
                    {field.defaultValue !== undefined && (
                        <div className="field-default mt-0.5 text-[13px] text-fd-muted-foreground/70">
                            Default <code>{field.defaultValue}</code>
                        </div>
                    )}
                    {field.values && field.values.length > 0 && (
                        <EnumValueList values={field.values} />
                    )}
                    {field.children && field.children.length > 0 && (
                        <details
                            className="mt-3 overflow-hidden rounded-xl border border-fd-border bg-fd-background/80"
                            open={autoExpand}
                        >
                            <summary className="cursor-pointer select-none px-3 py-2 font-semibold text-[12px] text-fd-muted-foreground transition-colors hover:text-fd-foreground">
                                {getChildSummaryLabel(title)}
                            </summary>
                            <div className="divide-y divide-fd-border border-fd-border border-t bg-white dark:bg-black/30">
                                <FieldRows
                                    depth={depth + 1}
                                    fields={field.children}
                                    title={title}
                                />
                            </div>
                        </details>
                    )}
                </div>
            </div>
        );
    };
    return (
        <>
            {visible.map(renderRow)}
            {remaining.length > 0 && (
                <details className="additional-fields bg-fd-muted/15">
                    <summary>Show {remaining.length} more</summary>
                    <div className="divide-y divide-fd-border border-fd-border border-t">
                        {remaining.map(renderRow)}
                    </div>
                </details>
            )}
        </>
    );
};

/** Use the same enum rows for compact choices and large expansion path lists. */
const EnumValueList = ({
    values,
}: {
    values: readonly string[];
}): ReactElement => {
    const list = (
        <ul className="divide-y divide-fd-border">
            {values.map((value) => (
                <li key={value}>
                    <code className="rounded-md border border-fd-border bg-fd-muted/60 px-1.5 py-0.75 font-mono text-[11.5px] text-fd-foreground">
                        {value || '""'}
                    </code>
                </li>
            ))}
        </ul>
    );
    return (
        <div className="field-values mt-3 overflow-hidden rounded-lg border border-fd-border bg-fd-background">
            {values.length > 12 ? (
                <details>
                    <summary>Allowed values ({values.length})</summary>
                    {list}
                </details>
            ) : (
                <>
                    <div className="border-fd-border border-b px-3 py-2 font-semibold text-[12px] text-fd-foreground">
                        Possible enum values
                    </div>
                    {list}
                </>
            )}
        </div>
    );
};

const getChildSummaryLabel = (tableTitle: string): string => {
    const normalized = tableTitle.toLowerCase();

    if (
        normalized.includes("input") ||
        normalized.includes("parameter") ||
        normalized.includes("header") ||
        normalized.includes("body") ||
        normalized.includes("query")
    ) {
        return "Show child parameters";
    }

    return "Show child fields";
};
