import type { Field } from "./reference-types";

/** Keep visible field names, choices, links and nested rows in Markdown exports. */
export const fieldList = (rows: readonly Field[], indent = ""): string =>
    rows
        .map((row) => {
            const type = row.typeHref
                ? `[${row.type}](${row.typeHref})`
                : row.type;
            const details = [
                type,
                row.defaultValue !== undefined
                    ? `default ${row.defaultValue}`
                    : "",
                row.required === undefined
                    ? ""
                    : row.required
                      ? "required"
                      : "optional",
            ]
                .filter(Boolean)
                .join(", ");
            const values = row.values?.length
                ? ` Allowed values include ${row.values.map((v) => `\`${v}\``).join(", ")}.`
                : "";
            return [
                `${indent}- \`${row.name}\` (${details}) ${row.description}${values}`.trimEnd(),
                row.children && fieldList(row.children, `${indent}  `),
            ]
                .filter(Boolean)
                .join("\n");
        })
        .join("\n");
