import { copyFile, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { createApiReference } from "@scalar/api-reference";
import { ROOT } from "./contracts";
import { generateOpenApi } from "./openapi";

// Keep the reference and optional preview out of the published package
export const OUTPUT = join(ROOT, "docs/public");

const CONFIG = {
    url: "./openapi.json",
    documentDownloadType: "json",
    hideClientButton: true,
    hideTestRequestButton: true,
    hideOpenInAiLinks: true,
    agent: { disabled: true },
    showDeveloperTools: "never",
    showOperationId: false,
    modelsSectionLabel: "Schemas",
    withDefaultFonts: false,
    persistAuth: false,
    telemetry: false,
} satisfies Parameters<typeof createApiReference>[1];

const PAGE = `<!doctype html>
<html lang="en">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="referrer" content="no-referrer">
        <title>Eventbrite TypeScript SDK</title>
        <link rel="icon" href="data:,">
    </head>
    <body>
        <div id="reference"></div>
        <noscript><a href="./openapi.json">Download the OpenAPI document</a></noscript>
        <script src="./scalar.js"></script>
        <script src="./reference.js"></script>
    </body>
</html>
`;

/**
 * Write a validated specification and optionally a self-hosted Scalar reference.
 *
 * @param specOnly - Skip browser assets for consumers that only need the JSON file.
 *
 * @returns A promise that resolves after all selected files have been written.
 *
 * @throws {Error} If validation fails or required browser assets are unavailable.
 */
export const build = async (specOnly = false): Promise<void> => {
    // Finish validation before replacing a previously usable specification
    const document = await generateOpenApi();
    await mkdir(OUTPUT, { recursive: true });
    await writeFile(
        join(OUTPUT, "openapi.json"),
        `${JSON.stringify(document, null, 2)}\n`,
    );
    if (specOnly) return;

    // Resolve the installed bundle through the package entry point, independent of hoisting
    const scalar = import.meta.resolve("@scalar/api-reference");
    const bundle = fileURLToPath(new URL("./browser/standalone.js", scalar));
    const packageRoot = fileURLToPath(new URL("../", scalar));

    // Serve all assets locally and retain the distribution's licence notices
    await Promise.all([
        copyFile(bundle, join(OUTPUT, "scalar.js")),
        copyFile(
            join(packageRoot, "LICENSE"),
            join(OUTPUT, "scalar-license.txt"),
        ),
        copyFile(
            join(packageRoot, "THIRD_PARTY_NOTICES"),
            join(OUTPUT, "third-party-notices.txt"),
        ),
        writeFile(
            join(OUTPUT, "reference.js"),
            `Scalar.createApiReference("#reference", ${JSON.stringify(CONFIG)});\n`,
        ),
        writeFile(join(OUTPUT, "index.html"), PAGE),
    ]);
};
