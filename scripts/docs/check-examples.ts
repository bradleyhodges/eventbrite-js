import { access, readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import ts from "typescript";

const ROOT = join(import.meta.dirname, "..", "..");
const DECLARATIONS = resolve(
    process.env.EVENTBRITE_SDK_DECLARATIONS ?? join(ROOT, "dist", "index.d.ts"),
);
const GUIDES = join(ROOT, "docs", "content", "docs");
const REFERENCE = join(ROOT, "docs", ".generated", "markdown");

interface Snippet {
    line: number;
    code: string;
}

/**
 * Check the examples a reader copies against the built package, without running requests.
 *
 * @remarks Set EVENTBRITE_SDK_DECLARATIONS to the package declaration in a packed
 *     consumer to check the published artefact instead of the local distribution.
 *
 * @throws {Error} If either source is missing, an example is empty or a snippet fails.
 */
const checkExamples = async (): Promise<void> => {
    // Verify the declaration exists before TypeScript can fall back to another package copy
    await access(DECLARATIONS);
    const [guides, reference] = await Promise.all([
        loadExamples(GUIDES, ".mdx"),
        loadExamples(REFERENCE, ".md"),
    ]);
    const modules = new Map([...guides, ...reference]);

    // Resolve imports exactly as a TypeScript consumer would, using the selected distribution
    const options: ts.CompilerOptions = {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.ESNext,
        moduleResolution: ts.ModuleResolutionKind.Bundler,
        moduleDetection: ts.ModuleDetectionKind.Force,
        noEmit: true,
        noUncheckedIndexedAccess: true,
        strict: true,
        skipLibCheck: true,
        types: ["node"],
        paths: { "@bradleyhodges/eventbrite-js": [DECLARATIONS] },
    };

    // Each block gets a private module so names cannot leak between unrelated examples
    const host = ts.createCompilerHost(options);
    const fromDisk = host.getSourceFile;
    host.getSourceFile = (name, language, onError, fresh) => {
        const code = modules.get(resolve(name));
        if (code === undefined) return fromDisk(name, language, onError, fresh);
        return ts.createSourceFile(
            name,
            code,
            language,
            true,
            ts.ScriptKind.TS,
        );
    };

    // A single program shares the SDK and Node declarations across all examples
    const program = ts.createProgram([...modules.keys()], options, host);
    const diagnostics = ts.getPreEmitDiagnostics(program);
    if (diagnostics.length)
        throw new Error(ts.formatDiagnostics(diagnostics, host));

    console.log(
        `Checked ${guides.size} guide and ${reference.size} reference TypeScript examples.`,
    );
};

/**
 * Read each page once and map its examples to virtual source files.
 *
 * @param root - Guide sources or the generated plain Markdown reference.
 * @param extension - Extension used in this source tree.
 *
 * @returns A virtual module per TypeScript block, named with its original starting line.
 *
 * @throws {Error} If a source tree contains no TypeScript examples.
 */
const loadExamples = async (
    root: string,
    extension: ".md" | ".mdx",
): Promise<Map<string, string>> => {
    // Generated MDX uses components whose snippet text is also emitted as reader-facing Markdown
    const files = (await readdir(root, { recursive: true }))
        .filter((name: string) => name.endsWith(extension))
        .sort();
    const examples = new Map<string, string>();
    for (const file of files) {
        const path = join(root, file);
        const page = await readFile(path, "utf8");
        const header = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(page)?.[1];
        if (
            extension === ".mdx" &&
            /^generated:\s*true\s*$/m.test(header ?? "")
        )
            continue;

        // Standalone method examples use the client introduced in Getting Started
        for (const block of typeScriptBlocks(page, path)) {
            const prefix =
                /\beventbrite\./.test(block.code) &&
                !/\b(?:const|let) eventbrite\b/.test(block.code)
                    ? 'import { createClient as createExampleClient } from "@bradleyhodges/eventbrite-js";\nconst eventbrite = createExampleClient();\n'
                    : "";
            examples.set(`${path}.line-${block.line}.ts`, prefix + block.code);
        }
    }
    if (!examples.size)
        throw new Error(`No TypeScript examples found in ${root}`);
    return examples;
};

/**
 * Extract labelled TypeScript fences while respecting other fenced formats and code titles.
 *
 * @param page - Markdown or MDX contents.
 * @param path - Path to report when a fence cannot be checked.
 *
 * @returns Source text and the first line number of each TypeScript example.
 *
 * @throws {Error} If a code block is unclosed or a TypeScript block is empty.
 */
const typeScriptBlocks = (page: string, path: string): Snippet[] => {
    const lines = page.split(/\r?\n/);
    const blocks: Snippet[] = [];
    let fence: { marker: string; language: string; start: number } | undefined;

    // A longer outer Markdown fence may contain shorter literal fences
    for (const [index, line] of lines.entries()) {
        if (!fence) {
            const match = /^\s*(`{3,}|~{3,})\s*([^\s{]*)/.exec(line);
            if (match?.[1])
                fence = {
                    marker: match[1],
                    language: match[2]?.toLowerCase() ?? "",
                    start: index + 1,
                };
            continue;
        }

        const close = line.trim();
        if (!close.startsWith(fence.marker) || !/^(`+|~+)$/.test(close))
            continue;
        if (fence.language === "ts" || fence.language === "typescript") {
            const code = lines.slice(fence.start, index).join("\n");
            if (!code.trim())
                throw new Error(`Empty example in ${path}:${fence.start}`);
            blocks.push({ line: fence.start + 1, code });
        }
        fence = undefined;
    }
    if (fence) throw new Error(`Unclosed code block in ${path}:${fence.start}`);
    return blocks;
};

await checkExamples();
