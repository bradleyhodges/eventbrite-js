import {
    DocsBody,
    DocsDescription,
    DocsPage,
    DocsTitle,
    MarkdownCopyButton,
    ViewOptionsPopover,
} from "fumadocs-ui/layouts/docs/page";
import { createRelativeLink } from "fumadocs-ui/mdx";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactElement } from "react";
import { getMDXComponents } from "@/components/mdx";
import { appName, siteUrl } from "@/lib/shared";
import {
    getPageImage,
    getPageMarkdownUrl,
    getSourceUrl,
    sectionName,
    source,
} from "@/lib/source";

type Props = PageProps<"/docs/[[...slug]]">;

export const dynamicParams = false;

const Page = async (props: Props): Promise<ReactElement> => {
    const params = await props.params;
    const page = source.getPage(params.slug);
    if (!page) notFound();

    const { body: MDX, toc } = await page.data.load();
    const markdownUrl = getPageMarkdownUrl(page);

    return (
        <DocsPage toc={toc} full={page.data.full} className="overflow-x-hidden">
            <DocsTitle>{page.data.title}</DocsTitle>

            <DocsDescription className="mb-0">
                {page.data.description}
            </DocsDescription>

            <div className="flex flex-wrap items-center gap-2 border-b pb-6">
                <MarkdownCopyButton markdownUrl={markdownUrl} />

                <ViewOptionsPopover
                    markdownUrl={markdownUrl}
                    githubUrl={getSourceUrl(page)}
                    pageUrl={new URL(page.url, siteUrl).href}
                />
            </div>

            <DocsBody>
                <MDX
                    components={getMDXComponents({
                        a: createRelativeLink(source, page),
                    })}
                />
            </DocsBody>
        </DocsPage>
    );
};

export default Page;

export const generateStaticParams = (): { slug: string[] }[] =>
    source.generateParams();

export const generateMetadata = async (props: Props): Promise<Metadata> => {
    const params = await props.params;
    const page = source.getPage(params.slug);
    if (!page) notFound();

    const { description } = page.data;
    const title = [page.data.title, sectionName(page)]
        .filter(Boolean)
        .join(" · ");
    const image = {
        url: getPageImage(page),
        width: 1200,
        height: 630,
        alt: `${title} · ${appName}`,
    };

    return {
        title: title === appName ? { absolute: title } : title,
        description,
        alternates: {
            canonical: page.url,
            types: { "text/markdown": `${page.url}.md` },
        },
        openGraph: {
            type: "article",
            title,
            description,
            siteName: appName,
            url: page.url,
            images: [image],
        },
        twitter: {
            card: "summary_large_image",
            title,
            description,
            images: [image],
        },
    };
};
