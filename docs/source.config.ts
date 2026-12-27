import { defineConfig } from "fumadocs-mdx/config";

// Collection-specific schemas and Markdown options live in src/lib/source.ts
export default defineConfig({
    mdxOptions: {
        rehypeCodeOptions: {
            themes: {
                light: "github-light",
                dark: "github-dark",
            },
        },
    },
});
