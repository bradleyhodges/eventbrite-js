# Eventbrite.js documentation

This private workspace serves the SDK guides and HTTP reference with Next.js and Fumadocs. It uses the repository’s pnpm version and lockfile. The site needs no Eventbrite credentials. All examples use synthetic responses.

## Run locally

From the repository root, install dependencies and start the development server.

```sh
pnpm install --frozen-lockfile
pnpm docs:dev
```

Open [the local site](http://localhost:3000). Edit guides in [content/docs](content/docs). To update the service references while the server is running, run `pnpm docs:generate` in a second terminal. The generator leaves unchanged output files alone.

## Maintain the reference

- Start with the public service signatures and their JSDoc in [src](../src). Keep the SDK’s camelCase method names and native Eventbrite field names.
- Add each request variant to [examples.ts](../scripts/docs/examples.ts), including the exact URL, request body, fictional response and provider source. The SDK route suite replays these examples with an injected Fetch implementation.
- Update the reading order, task titles and scope notes in [directory.ts](../scripts/docs/directory.ts). Review changes to both references and the [service directory](content/docs/services.mdx). Keep provider conflicts explicit until independently verified.
- [reference.ts](../scripts/docs/reference.ts) checks coverage, collects schemas and writes each reference page, the endpoint catalogue, navigation and public OpenAPI file. [entries.ts](../scripts/docs/entries.ts) builds the SDK and HTTP examples. [page.ts](../scripts/docs/page.ts) emits the matching Markdown and page-local field data. Update [search.ts](src/lib/search.ts) and its tests when changing the Markdown structure.
- Generated reference MDX, `.generated/`, section navigation and `public/openapi.json` are ignored. Changes there disappear on regeneration. Write new guides outside generated paths or explicitly include them in [the ignore rules](.gitignore).
- Use [the MDX components](src/components/mdx.tsx) for reference sections. Keep field data in the Markdown output through [source.ts](src/lib/source.ts). Keep TypeScript examples independent. On a generated service page, the first block supplies the shared client setup.

## Verification

| Command at repository root | Checks |
| --- | --- |
| `pnpm docs:check` | Generator types, reference coverage and app types |
| `pnpm docs:test` | Search, Markdown negotiation and components |
| `pnpm docs:build` | Regeneration and a production Next.js build |
| `pnpm verify` | SDK, docs, strict examples and a local crawl of the production build |

Run `pnpm verify:docs` after building the SDK to check only the documentation. Set `EVENTBRITE_SDK_DECLARATIONS` to an installed package’s absolute `index.d.ts` path to check examples against a packed release. The production check binds an ephemeral loopback port and checks the sitemap, page links and anchors, Markdown, search index, OpenAPI, missing routes and social images.

For manual checks, run `pnpm --dir docs start` after a build. Check both themes, narrow screens, keyboard navigation and copy controls. Search for `attendees.list` and `changed_since`. Follow the link to the corresponding HTTP operation and check its native response against the SDK example.

## Hosting assumptions

Use a Next.js server so `src/proxy.ts` can handle `.md` links and Markdown content negotiation. Set `NEXT_PUBLIC_SITE_URL` to an absolute HTTP(S) origin before building. It defaults to the package homepage, `https://eventbrite-js.oss.bhodges.me`. No provider token, scratch runner or live API connection is part of the site.

Inter is bundled locally through Fontsource. Search runs in the browser against the static index at `/api/search`. The SDK compiler and contract registry run only during generation. The root npm package includes the compiled SDK, its README and licence.
