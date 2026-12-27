import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fieldList } from "../../docs/src/lib/field-list";
import { formatReferencePath } from "../../docs/src/lib/reference-path";
import type { Field } from "../../docs/src/lib/reference-types";
import { ROOT } from "./contracts";

export const site = join(ROOT, "docs");
export const content = join(site, "content", "docs");

/** Avoid waking the development server when generated content is byte-identical. */
export const save = async (path: string, text: string): Promise<void> => {
    const original = await readFile(path, "utf8").catch(
        (error: NodeJS.ErrnoException) => {
            if (error.code !== "ENOENT") throw error;
        },
    );
    if (original === text) return;
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, text, "utf8");
};

export const block = (lang: string, title: string, example: string): string =>
    `\`\`\`${lang} title="${title}" lineNumbers\n${example}\n\`\`\``;

/** Produce the visual reference and its plain Markdown counterpart together. */
export class Page {
    readonly #mdx: string[] = [];
    readonly #markdown: string[] = [];
    readonly #tables: Field[][] = [];
    readonly #anchors = new Set<string>();
    constructor(
        readonly path: string,
        readonly title: string,
        readonly description: string,
    ) {}

    add(mdx: string, markdown = mdx): void {
        this.#mdx.push(mdx);
        this.#markdown.push(markdown);
    }

    /** Let Fumadocs index the outline alone when ReferenceHeader renders the linked title. */
    heading(title: string, id: string, outline?: string): void {
        if (this.#anchors.has(id))
            throw new Error(`Duplicate ${this.path}#${id}`);
        this.#anchors.add(id);
        const heading = `## ${title} [#${id}]`;
        this.add(outline ? `## ${outline} [toc] [#${id}]` : heading, heading);
    }

    /** Reference a page-local array to keep large model trees out of the MDX syntax tree. */
    table(title: string, rows: Field[]): void {
        if (!rows.length) return;
        const index = this.#tables.push(rows) - 1;
        this.add(
            `<FieldTable title="${title}" fields={tables[${index}]} />`,
            `**${title}**\n\n${fieldList(rows)}`,
        );
    }

    /** Show the grouped type outline in the browser and preserve per-model Markdown anchors. */
    shape(name: string, description: string, rows: Field[]): void {
        const index = this.#tables.push(rows) - 1;
        this.add(
            `<TypeShape typeName="${name}" description={${JSON.stringify(description)}} fields={tables[${index}]} />`,
            `## ${name} [#${name.toLowerCase()}]\n\n${description}\n\n${fieldList(rows)}`,
        );
    }

    /** Pair each operation with its own example on desktop and in the mobile reading order. */
    grid(options: {
        id: string;
        title: string;
        method?: string;
        path?: string;
        sdk?: string;
        description: string;
        tables: [title: string, rows: Field[]][];
        links: string;
        code: [
            request: string,
            response: string | { title: string; json: string },
            error?: { title: string; json: string },
        ];
    }): void {
        const { id, title, method, sdk, description, tables, links, code } =
            options;
        const path = options.path && formatReferencePath(options.path);
        const origin = this.path.split("/")[0];
        const outline =
            origin === "api-reference"
                ? `<ApiTocTitle method="${method}">${title}</ApiTocTitle>`
                : title;
        this.heading(title, id, outline);

        const props = Object.entries({ id, origin, title, method, path, sdk })
            .filter(([, value]) => value)
            .map(([key, value]) => `${key}={${JSON.stringify(value)}}`)
            .join(" ");
        const signature = [
            method && `\`${method} ${path}\``,
            sdk && `\`${sdk}\``,
        ]
            .filter(Boolean)
            .join(" · ");
        this.add(
            `<ReferenceGrid>\n\n<div>\n\n<ReferenceHeader ${props}>\n\n${description}\n\n</ReferenceHeader>`,
            `${signature}\n\n${description}`,
        );
        for (const [caption, rows] of tables) this.table(caption, rows);
        this.add(
            `<div className="reference-links">\n\n${links}\n\n</div>`,
            links,
        );
        this.add("</div>\n\n<CodeRail>", "");
        const [request, ...responses] = code;
        this.add(request);
        for (const response of responses) {
            if (!response) continue;
            // Keep plain text and HTTP status examples out of the request tabs
            if (typeof response === "string")
                this.add(
                    `<div data-rail-slot="response">\n\n${response}\n\n</div>`,
                    response,
                );
            else
                this.add(
                    `<ExampleResponse json={${JSON.stringify(response.json)}} title={${JSON.stringify(response.title)}} />`,
                    block("json", response.title, response.json),
                );
        }
        this.add("</CodeRail>\n\n</ReferenceGrid>", "");
    }

    /** Save fields and text before exposing a new page to the MDX indexer. */
    async write(): Promise<void> {
        const { path, title, description } = this;
        const metadata = `---\ntitle: ${JSON.stringify(title)}\ndescription: ${JSON.stringify(description)}\ngenerated: true\n---`;
        const generated = join(site, ".generated");
        const imports = this.#tables.length
            ? `import tables from "../../../.generated/fields/${path}.json";`
            : "";
        if (imports)
            await save(
                join(generated, "fields", `${path}.json`),
                `${JSON.stringify(this.#tables)}\n`,
            );
        await save(
            join(generated, "markdown", `${path}.md`),
            `${[`# ${title}`, description, ...this.#markdown]
                .filter(Boolean)
                .join("\n\n")}\n`,
        );
        await save(
            join(content, `${path}.mdx`),
            [metadata, imports, ...this.#mdx].filter(Boolean).join("\n\n") +
                "\n",
        );
    }
}
