import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { gzipSync } from "node:zlib";
import next from "next";
import { siteUrl } from "../src/lib/shared";

/** Crawl the built app without contacting the public origin or following any redirects. */
const checkSite = async (local: URL): Promise<void> => {
    const anchors = new Map<string, Set<string>>();
    const links = new Map<string, Set<string>>();
    const pages: string[] = [];
    let largest = { path: "", bytes: 0 };

    /** Exercise the actual proxy, static assets and route handlers over loopback. */
    const request = async (
        path: string,
        accept = "*/*",
        status = 200,
    ): Promise<Response> => {
        const url = new URL(path, local);
        assert.equal(url.origin, local.origin);
        const response = await fetch(url, {
            headers: { accept },
            redirect: "manual",
            signal: AbortSignal.timeout(15000),
        });
        assert.equal(
            response.status,
            status,
            `${path} (${accept}) returned ${response.status}`,
        );
        return response;
    };

    const sitemap = await (await request("/sitemap.xml")).text();
    for (const match of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
        const url = new URL(match[1] ?? "");
        assert.equal(url.origin, siteUrl.origin);
        pages.push(url.pathname);
    }
    assert(pages.includes("/") && pages.includes("/docs"));
    assert.equal(pages.length, new Set(pages).size);

    const index = await (await request("/llms.txt")).text();
    const full = await (await request("/llms-full.txt")).text();
    const search = await (await request("/api/search")).text();
    assert.equal(JSON.parse(search).type, "advanced");
    const api = await (await request("/openapi.json")).text();
    assert(JSON.parse(api).paths["/events/{event_id}/attendees/"]);
    const stale = /linxio|sdk-scratch|fuelwatch|fleet telemetry/i;
    for (const output of [index, full, search, api, sitemap])
        assert(!stale.test(output), "Stale copy in public data");

    // Static source checks alone cannot detect a heading ID rewritten by MDX or a broken rewrite
    for (const path of pages) {
        const canonical = new URL(path, siteUrl);
        const html = await (await request(path, "text/html")).text();
        assert(!stale.test(html), path);
        const href = /rel="canonical" href="([^"]+)"/.exec(html)?.[1];
        assert(href, `Missing canonical link on ${path}`);
        assert.equal(new URL(href).href, canonical.href, path);
        const size = gzipSync(html).length;
        if (size > largest.bytes) largest = { path, bytes: size };
        const ids = new Set<string>();
        const targets = new Set<string>();
        anchors.set(path, ids);
        links.set(path, targets);
        // Include non-heading targets such as the skip link to the article
        for (const match of html.matchAll(
            /<[a-z][\w-]*\b[^>]*\sid="([^"]+)"/g,
        )) {
            const id = match[1];
            assert(id && !ids.has(id), `Duplicate anchor ${path}#${id}`);
            ids.add(id);
        }
        for (const match of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)) {
            const url = new URL(match[1] ?? "", canonical);
            if (
                url.origin === siteUrl.origin &&
                url.pathname !== "/openapi.json"
            )
                targets.add(url.pathname + url.hash);
        }
        if (path === "/") continue;

        const md = await request(`${path}.md`);
        assert(
            md.headers.get("content-type")?.startsWith("text/markdown"),
            path,
        );
        const text = await md.text();
        assert(text.startsWith("# ") && !stale.test(text), path);
        assert(index.includes(`(${canonical.href}.md)`), path);
        assert(full.includes(text.trim()), `Missing full Markdown for ${path}`);
        for (const tag of text.matchAll(/^## .+? \[#([\w-]+)\]$/gm))
            assert(
                tag[1] && ids.has(tag[1]),
                `Unresolved heading on ${path}: ${tag[1]}`,
            );

        const image = await request(`/og${path}/image.png`);
        const bytes = Buffer.from(await image.arrayBuffer());
        assert.equal(image.headers.get("content-type"), "image/png");
        assert.equal(bytes.readUInt32BE(16), 1200);
        assert.equal(bytes.readUInt32BE(20), 630);
    }
    const missing: string[] = [];
    for (const [from, targets] of links)
        for (const target of targets) {
            const [path, hash] = target.split("#");
            const ids = anchors.get(path ?? "");
            if (!ids || (hash && !ids.has(decodeURIComponent(hash))))
                missing.push(`${from} → ${target}`);
        }
    assert.deepEqual(missing, []);
    const sample = "/docs/sdk-reference/attendees";
    const negotiated = await request(sample, "text/markdown");
    assert.equal(
        await negotiated.text(),
        await (await request(`${sample}.md`)).text(),
    );
    for (const path of [
        "/api/sdk-scratch",
        "/docs/missing-page",
        "/docs/missing-page.md",
    ])
        await (await request(path, "*/*", 404)).body?.cancel();

    console.log(
        `Checked ${pages.length} pages, internal links, Markdown, social images, search and OpenAPI.`,
    );
    console.log(
        `Largest page ${largest.path} (${largest.bytes} bytes gzip). Search index ${gzipSync(search).length} bytes gzip.`,
    );
};

// Bind an ephemeral local port only for the duration of the production verification
const server = createServer();
let app: ReturnType<typeof next> | undefined;
try {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    assert(address && typeof address === "object");
    // Next uses its configured port to resolve proxy rewrites back to this server
    app = next({ dev: false, hostname: address.address, port: address.port });
    await app.prepare();
    server.on("request", app.getRequestHandler());
    await checkSite(new URL(`http://127.0.0.1:${address.port}`));
} catch (error) {
    // Next installs an uncaught-exception handler when its server starts
    process.exitCode = 1;
    console.error(error);
} finally {
    server.close();
    await app?.close();
}
