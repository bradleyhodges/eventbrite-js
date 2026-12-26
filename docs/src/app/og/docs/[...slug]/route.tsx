import { generate as DefaultImage } from "fumadocs-ui/og";
import { notFound } from "next/navigation";
import { ImageResponse } from "next/og";
import { appName } from "@/lib/shared";
import { sectionName, source } from "@/lib/source";

export const dynamic = "force-static";
export const dynamicParams = false;

export const GET = async (
    _req: Request,
    { params }: RouteContext<"/og/docs/[...slug]">,
): Promise<Response> => {
    const { slug } = await params;
    if (slug.at(-1) !== "image.png") notFound();

    const page = source.getPage(slug.slice(0, -1));
    if (!page) notFound();

    return new ImageResponse(
        <DefaultImage
            title={page.data.title}
            description={page.data.description}
            site={[appName, sectionName(page)].filter(Boolean).join(" · ")}
            primaryColor="rgba(230,230,230,0.3)"
            primaryTextColor="#f2f2f2"
        />,
        {
            width: 1200,
            height: 630,
        },
    );
};

export const generateStaticParams = (): { slug: string[] }[] =>
    source.getPages().map((page) => ({ slug: [...page.slugs, "image.png"] }));
