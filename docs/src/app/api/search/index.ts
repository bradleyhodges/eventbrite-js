import { createFromSource } from "fumadocs-core/search/server";
import { docsSearchOptions, referenceSearchData } from "@/lib/search";
import { getLLMText, source } from "@/lib/source";

/** Use the authored structure for guides and the companion data for generated pages. */
export const search = createFromSource(source, {
    search: docsSearchOptions.search,
    buildIndex: async (page) => ({
        id: page.url,
        title: page.data.title,
        description: page.data.description,
        url: page.url,
        structuredData: page.data.generated
            ? referenceSearchData(await getLLMText(page), page.slugs[0])
            : await page.data.structuredData(),
    }),
});
