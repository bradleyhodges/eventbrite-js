import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import { build, OUTPUT } from "./site";

const PORT = Number(process.argv[2] ?? 4783);
const ASSETS = new Map([
    ["/index.html", "text/html"],
    ["/openapi.json", "application/json"],
    ["/scalar.js", "text/javascript"],
    ["/reference.js", "text/javascript"],
    ["/scalar-license.txt", "text/plain"],
    ["/third-party-notices.txt", "text/plain"],
]);

// Build before binding the preview port so invalid documents fail visibly
await build();

// Limit the preview to generated files, even if other build outputs share the directory
createServer(async (request, response) => {
    const path =
        request.url === "/" ? "/index.html" : request.url?.split("?")[0];
    const type = path && ASSETS.get(path);
    if (!path || !type || !["GET", "HEAD"].includes(request.method ?? "")) {
        response.writeHead(404).end();
        return;
    }

    try {
        // Keep the preview read-only and prevent requests to remote services
        const data = await readFile(join(OUTPUT, path));
        response.writeHead(200, {
            "Content-Type": `${type}; charset=utf-8`,
            "Cache-Control": "no-store",
            "Content-Security-Policy":
                "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; worker-src 'self' blob:; frame-ancestors 'none'",
            "X-Content-Type-Options": "nosniff",
        });
        response.end(data);
    } catch {
        // Keep filesystem paths out of the browser if a file disappears during a rebuild
        response
            .writeHead(500)
            .end("Rebuild the Eventbrite reference and reload this page.");
    }
}).listen(PORT, "127.0.0.1", () => {
    console.log(`Eventbrite SDK reference at http://127.0.0.1:${PORT}`);
});
