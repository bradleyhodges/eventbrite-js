import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { asMarkdown, md } from "fumadocs-core/server";
import { llms, loader } from "fumadocs-core/source";
import { lucideIconsPlugin } from "fumadocs-core/source/lucide-icons";
import { pageSchema } from "fumadocs-core/source/schema";
import { defineDocs } from "fumadocs-mdx/macro";
import type { ReactNode } from "react";
import { z } from "zod";
import { fieldList } from "./field-list";
import type { Field } from "./reference-types";
import {
    docsContentRoute,
    docsImageRoute,
    docsRoute,
    repositoryUrl,
    siteUrl,
} from "./shared";

const docs = defineDocs({
    dir: "content/docs",
    docs: {
        // Load only the requested page and keep generated references identifiable
        async: true,
        schema: pageSchema.extend({ generated: z.boolean().optional() }),
        postprocess: {
            includeProcessedMarkdown: {
                output: "function",
                // Render structured fields. Keep prose and examples inside layout components.
                filterElement: (node) => {
                    if (
                        node.type !== "mdxJsxFlowElement" &&
                        node.type !== "mdxJsxTextElement"
                    )
                        return true;
                    return [
                        "FieldTable",
                        "ReferenceHeader",
                        "MultiPackageManager",
                        "ServiceTable",
                    ].includes(node.name ?? "")
                        ? true
                        : "children-only";
                },
            },
        },
    },
});

export const source = loader(docs.toFumadocsSource(), {
    baseUrl: docsRoute,
    plugins: [lucideIconsPlugin()],
});

export type DocsPage = (typeof source)["$inferPage"];

/** Distinguish services that have a page in both references. */
export const sectionName = ({ slugs }: DocsPage): string | undefined => {
    if (slugs.length < 2) return;
    if (slugs[0] === "sdk-reference") return "SDK reference";
    if (slugs[0] === "api-reference") return "API reference";
};

/** Point contributors at the generator when the rendered MDX is a build artifact. */
export const getSourceUrl = (page: DocsPage): string => {
    const file = page.data.generated
        ? "scripts/docs/reference.ts"
        : `docs/content/docs/${page.path}`;
    return `${repositoryUrl}/blob/main/${file}`;
};

export const getPageImage = (page: DocsPage): string =>
    [docsImageRoute, ...page.slugs, "image.png"].join("/");

export const getPageMarkdownUrl = (page: DocsPage): string =>
    [docsContentRoute, ...page.slugs, "content.md"].join("/");

/**
 * Read the generated reference alongside its MDX. JSX tables and examples
 * cannot be recovered by stripping the components from the rendered page.
 *
 * @param page - A page resolved by the content loader, never a request path.
 *
 * @throws If a generated reference has lost its Markdown companion.
 */
export const getLLMText = async (page: DocsPage): Promise<string> => {
    if (page.data.generated) {
        const file = join(
            process.cwd(),
            ".generated",
            "markdown",
            ...page.slugs,
        );
        return readFile(`${file}.md`, "utf8");
    }

    // Resolve the same MDX with text equivalents for data passed through props
    const guide = source.getPage(page.slugs, {
        props: {
            components: {
                FieldTable,
                ReferenceHeader,
                MultiPackageManager,
                ServiceTable,
            },
        },
    });
    if (!guide) throw new Error(`Unknown documentation page ${page.url}`);
    // Keep the task heading and its anchor without exposing the MDX outline directive
    const text = (await guide.data.getText("processed")).replace(
        /^(## .+) \[toc\](?= \[#)/gm,
        "$1",
    );
    return [`# ${page.data.title}`, page.data.description, text.trim()]
        .filter(Boolean)
        .join("\n\n");
};

/** Reuse the generated references' Markdown for hand-authored field tables. */
const FieldTable = ({
    title,
    fields,
}: {
    title: string;
    fields: Field[];
}): string | null =>
    asMarkdown() ? `**${title}**\n\n${fieldList(fields)}` : null;

/** Retain the method signature and description of each SDK helper. */
const ReferenceHeader = ({
    sdk,
    children,
}: {
    sdk?: string;
    children: ReactNode;
}): Promise<string> | null =>
    asMarkdown() ? md`${sdk ? `\`${sdk}\`\n\n` : ""}${children}` : null;

/** Include the commands from the install tabs when copying the page as Markdown. */
const MultiPackageManager = ({
    packageName,
}: {
    packageName: string;
}): string | null =>
    asMarkdown()
        ? `\`\`\`bash\npnpm add ${packageName}\nnpm install ${packageName}\nyarn add ${packageName}\nbun add ${packageName}\n\`\`\``
        : null;

const ServiceTable = ({
    rows,
}: {
    rows: { service: string; methods: string }[];
}): string | null =>
    asMarkdown()
        ? rows
              .map(({ service, methods }) => `- \`${service}\` — ${methods}`)
              .join("\n")
        : null;

// Export every page in navigation order, with absolute Markdown links in the index
export const markdown = llms(source, {
    renderPage: getLLMText,
    renderUrl: ({ url }) => new URL(`${url}.md`, siteUrl).href,
});
