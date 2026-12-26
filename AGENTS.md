# eventbrite-js

- Before implementing a change or preparing a commit, read the
  [commit rules](.agents/docs/COMMIT_RULES.md).
- Before writing TypeScript or JavaScript (including TSX, JSX, MJS and CJS),
  apply the [code style guide](.agents/docs/CODE_STYLE.md).
- Check for instructions in affected subdirectories. Prefer project skills
  over same-named personal copies.

## Project layout

- [src/index.ts](src/index.ts) defines the public API of the Node.js SDK.
  The npm package `@bradleyhodges/eventbrite-js` includes the compiled SDK
  in `dist/`, the root [README](README.md) and the licence.
- [tests/](tests/) contains SDK runtime tests and consumer type assertions.
- [docs/](docs/) is a private Next.js and Fumadocs workspace. Edit guides in
  `docs/content/docs/` and the site in `docs/src/`.
- [scripts/](scripts/) contains repository tooling. The generators in
  `scripts/docs/` build both references and OpenAPI from SDK types, JSDoc
  and request examples.

## Implementation

- Use Biome. Never run ESLint. Justify new production dependencies.
- Keep unrelated changes intact. Isolate conflicting or concurrent work.
- When changing a service contract, update its
  [route examples](scripts/docs/examples.ts) and tests together. The route
  tests replay these examples offline. Keep
  [response samples](scripts/docs/samples/) anonymised.
- For reference or site work, follow the [docs workflow](docs/README.md).
  Edit the sources and run `pnpm docs:generate` to refresh pages marked
  `generated: true`, reference navigation, `docs/.generated/` and
  `docs/public/openapi.json`. Git ignores these outputs.

## Checks and completion

Use the pnpm version pinned in [package.json](package.json) and run
`pnpm install --frozen-lockfile` from the repository root. Choose checks
according to the change.

- `pnpm typecheck` checks SDK sources and the tsup config. `pnpm test` checks
  the types in `tests/` and runs `tests/*.test.ts` with Node's test runner.
- `pnpm build` runs [version selection](scripts/prebuild.mjs), regenerates
  `build/openapi.json` and rebuilds `dist/` with ESM, CommonJS and type
  declarations. Keep the current version unless asked to change it. Review
  changes to the tracked outputs, including `src/version.ts`, before staging.
- `pnpm verify:sdk` runs Biome, type checks, tests, the SDK build and OpenAPI
  generation.
- `pnpm docs:check` checks generator and site types. `pnpm docs:test` runs
  Vitest. Build the SDK before running `pnpm verify:docs`, which also checks
  examples against `dist/index.d.ts` by default, builds the site and crawls
  it locally.
- `pnpm verify` runs SDK verification followed by docs verification. Use it
  for changes spanning the SDK and its generated references.

Check the original behaviour and affected flows directly. Never weaken tests
or suppress diagnostics to get a pass. Limit repairs to three distinct
approaches. Review the staged diff and verification evidence before each local
milestone commit. Publication requires explicit authorisation. Report
outstanding failures and unverified work.
