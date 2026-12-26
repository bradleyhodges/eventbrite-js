import { defineConfig } from "tsup";

export default defineConfig({
    entry: ["src/index.ts"],
    outDir: "dist",
    clean: true,

    // Inherit the language target from tsconfig and keep node: imports explicit for bundlers
    platform: "node",
    removeNodeProtocol: false,

    // Use esbuild's tree shaking alone so CommonJS namespace imports retain only named exports
    format: ["cjs", "esm"],
    splitting: false,
    dts: true,

    // Keep stack traces readable and let applications choose their own minification
    sourcemap: true,
    minify: false,
});
