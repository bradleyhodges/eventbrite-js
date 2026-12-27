export const appName = "eventbrite-js";
export const packageName = "@bradleyhodges/eventbrite-js";
export const repositoryUrl = "https://github.com/bradleyhodges/eventbrite-js";
export const docsRoute = "/docs";
export const docsImageRoute = "/og/docs";
export const docsContentRoute = "/llms.mdx/docs";

export const eventBriteApiBaseUrl = "https://www.eventbriteapi.com";

/**
 * Use the same origin for metadata and machine-readable links in every build.
 * The application serves root-relative routes and has no deployment subpath.
 *
 * @param value - Explicit public origin or the production default.
 *
 * @throws {TypeError} If the URL cannot serve as a public HTTP(S) origin.
 */
const siteOrigin = (value: string): URL => {
    const url = new URL(value);
    if (
        !["https:", "http:"].includes(url.protocol) ||
        url.username ||
        url.password ||
        url.pathname !== "/" ||
        url.search ||
        url.hash
    )
        throw new TypeError("NEXT_PUBLIC_SITE_URL must be an HTTP(S) origin.");
    return url;
};

export const siteUrl = siteOrigin(
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://eventbrite-js.oss.bhodges.me",
);
