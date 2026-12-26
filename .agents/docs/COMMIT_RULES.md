# eventbrite-js commit rules

These rules apply to all coding agents working in this repository. Use
Conventional Commits for every commit.

## When to commit

Commit each coherent, verified milestone locally unless the user requests
otherwise. Check the applicable guides, run relevant checks and inspect the
staged diff before committing. Stage only owned changes. A local commit does
not authorise pushing, opening a PR, publishing or deploying.

Major changes include the following.

- New, removed or materially changed functionality.
- Completed features, fixes and task milestones.
- Substantive refactoring, new tests or material changes to existing tests.
- Changes to configuration, build tooling, deployment or package structure.
- Prerequisites on which later work materially depends.

Commit completed prerequisites before building on them. Exploratory edits,
temporary debugging and unfinished work can wait until the change is coherent.
Exclude debugging artefacts and unrelated edits.

Assess backwards compatibility separately. Even a small fix can be breaking.

## Message format

**Limit every line to 100 characters.** Include a header in every commit.
Leave one blank line between the header, optional body and any footer block.

```text
<type>(<scope>/<theme>): <subject>

<body>

<footer>
```

Omit unused separators and parentheses. Insert `!` immediately before the
colon for breaking changes. Follow the colon with one space.

## Type

Choose the most specific type that describes the purpose of the change.

| Type | Use for |
| --- | --- |
| `feat` | New SDK or documentation site functionality. |
| `fix` | Correction of faulty behaviour. |
| `perf` | Performance improvements. |
| `refactor` | Restructuring code without changing behaviour. |
| `style` | Formatting, whitespace or lint corrections with no semantic effect. |
| `test` | Adding, correcting or improving tests. |
| `docs` | Documentation-only changes. |
| `build` | Build systems, packaging or dependencies that change how the project builds. |
| `ci` | Continuous integration or delivery workflows, configuration and scripts. |
| `infra` | Operational infrastructure, deployment, monitoring, backups or recovery procedures. |
| `release` | Preparing an SDK release. |
| `revert` | Reversing a previous commit. Follow the revert format below. |
| `chore` | Routine maintenance for which no more specific type applies. |

**Never use `chore` for production SDK or site code.** Prefer `refactor` for
internal restructuring and `style` for formatting alone. Reserve `chore` for
routine dependency or tooling updates, ignore files and similar housekeeping.
Use `build` for build changes and `ci` for pipelines. Breaking maintenance,
such as dropping runtime support, may warrant `chore!`.

## Scope

**Include a scope** when one supported scope describes the change. Choose
the most useful term for changelog readers. Omit it when none fits.

| Scope | Applies to |
| --- | --- |
| `api` | Eventbrite SDK in `src/`, including services, transport and public types. |
| `docs` | Documentation workspace, guides and reference content. |
| `src` | Site layouts, components and routes in `docs/src/`. |
| `README` | Root package README. |
| `script` | Repository tooling in `scripts/`, including the reference generators. |
| `ci` | Automated checks and workflow tooling. |

Use the scope of the behaviour under test for test changes. When an SDK
change also updates its examples, declarations or OpenAPI output, keep the
SDK scope for the whole change.

### Themes

Append a theme when it narrows the scope. Use at most one slash inside the
parentheses.

| Scope | Supported themes |
| --- | --- |
| `api` | `http` for transport and routes, `schemas` for data shapes and public types. |
| `src` | `layout`, `ui`, `style`, `assets`, `proxy` |
| `script` | `schemas` for schema generation, `utilities` for shared helpers. |

## Subject, body and footer

- **Subject.** Begin with a lower-case imperative verb in the present tense.
  Summarise the change and omit the final full stop.
- **Body.** Where useful, describe the change in the imperative present tense.
  Explain the previous behaviour and the motivation.
- **Footer.** Record breaking changes. Include a
  [closing reference](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/linking-a-pull-request-to-an-issue)
  for each issue fully resolved by the commit, such as `Closes #42`.

### Example headers

```text
feat(api): accept OAuth access tokens in createClient
fix(api/schemas): allow null continuation tokens on webhook pages
refactor(script): share schema generation across both references
perf(src/layout): reduce the JavaScript loaded by the docs layout
test(api/http): cover cancellation during retry backoff
docs(README): document client setup with a private token
docs: document the verification workflow
build(api): emit declarations for CommonJS consumers
ci(docs): check the documentation build on pull requests
chore: update development dependencies
```

### Example with a body and issue reference

```text
fix(api/http): preserve filters when resuming an attendee list

Carry the original filters into each continuation request.
Previously, later pages included attendees outside the requested date range.

Closes #42
```

## Breaking changes

For every incompatible change, use both `!` in the header and a literal
`BREAKING CHANGE:` footer. Explain the incompatibility and any migration
steps. For example, a required argument changes the contract for callers.

```text
fix(api/schemas)!: require an organisation for report requests

BREAKING CHANGE: Pass both organization and event_ids to reports.sales and reports.attendees.
Resolves #3
```

## Reverts

Use `revert: <original header>`, retaining the original scope. Include
`This reverts commit <hash>.` in the body with the full original SHA.

If necessary, shorten the original subject to meet the line limit and include
the complete original header in the body, wrapped to fit. For a breaking
revert, use `revert!:` and include the breaking change footer.

```text
revert: feat(api): accept OAuth access tokens in createClient

This reverts commit 0123456789abcdef0123456789abcdef01234567.
```
