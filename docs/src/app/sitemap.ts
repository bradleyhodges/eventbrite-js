import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/shared";
import { source } from "@/lib/source";

/** List canonical HTML pages once, excluding alternate formats and generated assets. */
const sitemap = (): MetadataRoute.Sitemap => [
    { url: siteUrl.href },
    ...source
        .getPages()
        .map(({ url }) => ({ url: new URL(url, siteUrl).href })),
];

export default sitemap;
