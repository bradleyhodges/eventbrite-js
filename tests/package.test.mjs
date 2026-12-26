import { execFileSync } from "node:child_process";
import { copyFile, cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const ROOT = join(import.meta.dirname, "..");

test("strict Node-only consumers compile and run against both package entry points", async (t) => {
    // Keep the consumers outside the checkout so imports can only resolve the built files
    const project = await mkdtemp(join(tmpdir(), "eventbrite-consumer-"));
    t.after(() => rm(project, { recursive: true, force: true }));
    const installed = join(
        project,
        "node_modules",
        "@bradleyhodges",
        "eventbrite-js",
    );
    await cp(join(ROOT, "dist"), join(installed, "dist"), { recursive: true });
    await copyFile(join(ROOT, "package.json"), join(installed, "package.json"));

    // Compile identical source through the import and require branches of the export map
    const consumer = join(import.meta.dirname, "package", "consumer.mts");
    for (const extension of ["mts", "cts"])
        await copyFile(consumer, join(project, `consumer.${extension}`));

    const options = { cwd: project, stdio: "inherit", windowsHide: true };
    execFileSync(
        process.execPath,
        [
            join(ROOT, "node_modules", "typescript-compiler", "bin", "tsc"),
            "--strict",
            "--noEmitOnError",
            "--module",
            "NodeNext",
            "--target",
            "ES2022",
            "--lib",
            "ES2022",
            "--types",
            "node",
            "--typeRoots",
            join(ROOT, "node_modules", "@types"),
            "consumer.mts",
            "consumer.cts",
        ],
        options,
    );

    // Plain Node must load both formats without a TypeScript loader
    for (const extension of ["mjs", "cjs"])
        execFileSync(process.execPath, [`consumer.${extension}`], options);
});
