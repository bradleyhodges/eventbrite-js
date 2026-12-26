import { notFound } from "next/navigation";
import { siteUrl } from "@/lib/shared";
import { getLLMText, source } from "@/lib/source";

export const dynamic = "force-static";
export const dynamicParams = false;

export const GET = async (
    _req: Request,
    { params }: RouteContext<"/llms.mdx/docs/[[...slug]]">,
): Promise<Response> => {
    const { slug } = await params;
    if (slug?.at(-1) !== "content.md") notFound();

    const page = source.getPage(slug.slice(0, -1));
    if (!page) notFound();

    return new Response(await getLLMText(page), {
        headers: {
            "Content-Type": "text/markdown; charset=utf-8",
            Link: `<${new URL(page.url, siteUrl).href}>; rel="canonical"`,
            Vary: "Accept",
            "X-Content-Type-Options": "nosniff",
        },
    });
};

export const generateStaticParams = (): { slug: string[] }[] =>
    source.getPages().map((page) => ({ slug: [...page.slugs, "content.md"] }));
