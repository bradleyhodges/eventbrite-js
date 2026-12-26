# eventbrite.js

## Project layout

- `src`: the main source code of the SDK, which is published as the `@bradleyhodges/eventbrite-js` package on npm.
- `dist`: the compiled output of the SDK, which is published to npm and used by downstream applications.
- `docs`: documentation for the SDK, including the README and any additional markdown files (fumadocs).
- `scripts`: development and deployment utility scripts for the repository.

Before implementation or preparing a commit, read [the commit rules](docs/agents/COMMIT_RULES.md).
Before writing TypeScript, Javascript, or CJS, apply [the style guide](docs/agents/CODE_STYLE.md).
Check instructions in affected subdirectories. Prefer project Skills over same-named personal copies.

## Implementation

- Use Biome. Never run ESLint. Justify new production dependencies.
- Keep unrelated changes intact. Isolate conflicting or concurrent work.

## Checks and completion

Use the pinned pnpm version and `pnpm install --frozen-lockfile`. `pnpm build` builds the SDK. `pnpm test` 
verifies the SDK types. Never weaken tests or suppress diagnostics to get a pass. Bound repair attempts 
to three distinct approaches.

Check the original behaviour and any affected flows directly. Review the staged
diff and verification evidence before each local milestone commit. Publication
requires explicit authorisation. Report outstanding failures and unverified work.