import { isMarkdownPreferred, rewritePath } from "fumadocs-core/negotiation";
import { type NextRequest, NextResponse } from "next/server";
import { docsContentRoute, docsRoute } from "@/lib/shared";

export const config = { matcher: ["/docs/:path*", "/docs.md"] };

const { rewrite: rewriteDocs } = rewritePath(
    `${docsRoute}{/*path}`,
    `${docsContentRoute}{/*path}/content.md`,
);
const { rewrite: rewriteSuffix } = rewritePath(
    `${docsRoute}{/*path}.md`,
    `${docsContentRoute}{/*path}/content.md`,
);

/**
 * Serve an explicit .md URL or a negotiated Markdown representation using
 * the same prebuilt file as the page copy button. Keep ordinary URLs intact.
 *
 * @param request - Incoming documentation request.
 */
export const proxy = (request: NextRequest): NextResponse => {
    const { pathname } = request.nextUrl;
    const markdownPath =
        rewriteSuffix(pathname) ||
        (isMarkdownPreferred(request) && rewriteDocs(pathname));

    // Both representations share a URL, so caches must respect the Accept header
    const headers = { Vary: "Accept" };
    if (!markdownPath) return NextResponse.next({ headers });

    // Change only the pathname, preserving the origin and query parameters
    const url = request.nextUrl.clone();
    url.pathname = markdownPath;
    return NextResponse.rewrite(url, { headers });
};
