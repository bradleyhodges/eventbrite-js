import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import ts from "typescript";
import * as esm from "../dist/index.js";

const cjs = createRequire(import.meta.url)("../dist/index.cjs");

/**
 * Restore type-only re-exports flattened into value exports by the declaration bundler.
 * Keep the original class declarations so consumers can still type their services.
 *
 * @param filename - Declaration bundle for one module format.
 * @param runtime - The JavaScript exports available to consumers of that format.
 */
const finaliseDeclarations = async (filename, runtime) => {
    const path = join(import.meta.dirname, "..", "dist", filename);
    const text = await readFile(path, "utf8");
    const source = ts.createSourceFile(filename, text, ts.ScriptTarget.Latest);

    // Only change named export specifiers, leaving aliases, JSDoc and type definitions intact
    const offsets = [];
    for (const statement of source.statements) {
        if (
            !ts.isExportDeclaration(statement) ||
            statement.isTypeOnly ||
            !statement.exportClause ||
            !ts.isNamedExports(statement.exportClause)
        )
            continue;

        for (const specifier of statement.exportClause.elements)
            if (
                !specifier.isTypeOnly &&
                !Object.hasOwn(runtime, specifier.name.text)
            )
                offsets.push(specifier.getStart(source));
    }

    // Apply insertions from the end so the original source offsets remain valid
    if (!offsets.length) return;
    let output = text;
    for (const offset of offsets.reverse())
        output = `${output.slice(0, offset)}type ${output.slice(offset)}`;
    await writeFile(path, output);
};

await finaliseDeclarations("index.d.ts", esm);
await finaliseDeclarations("index.d.cts", cjs);
