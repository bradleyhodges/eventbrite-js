# eventbrite-js code style

Apply these conventions to TypeScript and JavaScript across the SDK, tests,
scripts and docs site, including TSX, JSX, MJS and CJS. Type annotations
apply only to TypeScript. The React and Next.js guidance applies to the docs
site. See [AGENTS.md](../../AGENTS.md) for repository checks.

Write declarative code that a developer can follow from the entrypoint through
each meaningful operation. Use JSDoc to explain the contract and inline comments
to explain the implementation.

## General requirements

- Prefer explicit types, descriptive names and predictable control flow.
- Preserve public contracts unless explicitly instructed to change them.
- Keep SDK methods in camelCase and preserve Eventbrite's native field names
  in request and response types. Check public exports in
  [src/index.ts](../../src/index.ts) and consumer expectations in
  [tests/consumer.types.ts](../../tests/consumer.types.ts).
- Limit refactoring and formatting to the work requested.
- Follow repository configuration and established framework requirements.
  Depart from these conventions only where a technical constraint requires it.
- Preserve correctness, type safety, security and runtime performance when
  making stylistic decisions.

## Module organisation

Arrange each module in the following order, subject to runtime dependencies.

1. Preserve a script's shebang on the first line. In docs site modules, put
   directives such as `"use client"` before imports and leave a blank line
   after the directive block.
2. Keep imports together and follow Biome's import ordering. Use `import type`
   for type-only imports and inline `type` for types in mixed imports.
3. Group related module-wide configuration constants after imports and
   standalone exports. Use `UPPER_SNAKE_CASE` where consistent with local
   conventions. Related constants may share a group without blank lines.
4. Keep service classes and exported functions near their request and
   response types. In site modules, place the principal page, component or
   route handler near the top with its supporting types.
5. Arrange helpers, child components and their types in the order the reader
   encounters them.

Separate import and export blocks from adjacent code with one blank line.
Avoid unused imports, unnecessary re-exports and circular dependencies.

## Functions and types

- Prefer `const` arrow functions for standalone functions, callbacks, handlers
  and components. Keep class methods for SDK services that share behaviour
  through [ResourceApi and CollectionService](../../src/baseApi.ts).
- Use function declarations where required by a framework, hoisting,
  generator semantics or another technical constraint.
- Explicitly type parameters. Declare return types for exported functions,
  public methods and complex internal functions, including async functions.
- Use expression bodies for simple, readable expressions. Use block bodies
  for multiple logical operations.
- Prefer guard clauses and early returns. Omit braces for single-statement
  conditions where permitted and unambiguous.
- Use `const` by default and `let` only for reassignment.
- Use `camelCase` for functions and variables, and `PascalCase` for types,
  interfaces, classes and React components.
- Maintain strict TypeScript compatibility. Use meaningful types, prefer
  `unknown` for unverified values and avoid `any`, unnecessary type assertions
  and non-null assertions.

## Error handling and reliability

Preserve the SDK's two failure paths. Service calls such as `users.me()`
and `attendees.list()` return [typed results](../../src/result.ts). Check
`result.error` because a successful write can return null data. Raw requests,
OAuth exchanges and async iterators can throw. Keep that distinction in tests
and documentation.

- Validate inputs and environmental configuration at appropriate boundaries.
- Handle expected failures explicitly.
- Preserve meaningful error information.
- Avoid silently swallowing exceptions.
- Do not expose secrets or sensitive implementation details in errors or logs.
- Use the [transport](../../src/transport.ts) retry policy for transient
  failures on repeatable reads. Preserve timeouts and cancellation. Keep
  writes, upload grants, file transfers and OAuth exchanges single-attempt.
- Release resources and clean up temporary state where necessary.
- Do not introduce redundant defensive checks when types or validated invariants
  already guarantee correctness.

## Documentation

### JSDoc

Place a JSDoc block immediately above every substantive named function or
method. Explain its purpose, contract and relevant guarantees in concise
English. Include constraints or security considerations where they affect use.

Write public JSDoc for SDK consumers. The
[contract reader](../../scripts/docs/contracts.ts) uses method summaries
and the [schema generator](../../scripts/docs/schemas.ts) reads type and
field descriptions.

- Omit JSDoc for trivial, self-explanatory declarations when it adds no value.
- Straightforward top-level docs pages, layouts, routes and components
  generally qualify for this exception. Document any non-obvious behaviour.
- Document named helper functions nested inside these exports. Assess nested
  components on their own merits.
- Avoid placeholders, redundant type declarations and descriptions that merely
  repeat a name or signature.

Use the following groups where applicable. Leave one blank JSDoc line between
groups and keep related tags together.

| Group | Content |
| --- | --- |
| Summary | State the responsibility. Separate additional paragraphs with blank lines. |
| Parameters | Give each parameter one `@param name - description` entry, in declaration order. Keep consecutive entries together. |
| Result | Describe the result with `@returns`. |
| Failures | Use `@throws` for exceptions. Describe returned failures in `@returns`. |
| Examples | Include `@example` for complex or non-obvious public APIs. |
| Remarks | Use `@remarks` for additional guidance. Separate it from `@example`. |
| Deprecation | Use `@deprecated` where applicable. Identify the replacement when available. |

### Implementation comments

Substantive implementations must read as a sequence of meaningful operations.

- Place a concise `//` comment immediately above each operation or closely
  related group. Aim for one sentence, beginning with a capital letter. Don't add
  full stops at the end of the line.
- Explain intent, constraints and consequences, particularly for validation,
  failure handling and decisions that affect subsequent steps.
- Skip trivial statements and avoid repeating syntax or preceding comments.
- Omit step numbers, decorative separators and banners.
- Update comments and JSDoc whenever the implementation or contract changes.
- Use natural, professional English.

## Formatting

Follow the repository's [Biome configuration](../../biome.json).

- Indent with four spaces. Never use tabs.
- Separate distinct logical operations with exactly one blank line. Keep
  related statements together and put unrelated statements on separate lines.
- Use semicolons, double-quoted strings and trailing commas in multiline
  arrays, objects, parameter lists and argument lists wherever supported.
- Wrap lengthy expressions and calls. Indent continuations consistently and
  align closing delimiters with their opening expression.
- In multiline JSX, leave one blank line between sibling nodes, including
  conditional expressions. Put the first child directly below its opening
  tag without an intervening blank line. Preserve meaningful inline whitespace.

## Repository examples

- [createClient](../../src/index.ts) documents configuration, failure
  conditions and an example before constructing the account's services.
- [UserApi](../../src/users.ts) shows a typed service method, path parameters
  and conversion of request errors to service results.
- [Route tests](../../tests/routes.test.ts) use an injected Fetch function to
  inspect the actual HTTP request and check the returned SDK result.
- [CopyScope](../../docs/src/components/copy-text-inline.tsx) shows a client
  component with typed props, a nested handler and accessible feedback.

## Diagnostics

Fix the cause of TypeScript, Biome or Knip diagnostics. Document the technical
reason for any necessary exception. Never suppress a diagnostic to make a
check pass.
