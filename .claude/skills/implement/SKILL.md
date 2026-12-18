---
name: implement
description: Implement everything in a plan file end-to-end. Works through every phase and task sequentially, marks each complete in the plan, runs typecheck after every TypeScript change, and does not stop until all tasks are done.
argument-hint: [plan-name]
disable-model-invocation: true
---

Implement the plan: $ARGUMENTS

## Workflow
1. Read the full plan file at `plans/<name>.md`
2. Read all plan files listed in `Depends On`
3. Read every source file listed in `File Changes` that already exists
4. If anything in the plan is ambiguous, ask one focused question before starting — do not ask multiple questions at once
5. Execute each task in order, following all rules below
6. After each TypeScript change, run typecheck and fix all errors before continuing
7. Mark each task complete in the plan file immediately after finishing it
8. When all tasks are done, set `## Status` to `Done` and write a short summary of what was built

---

## Execution Rules

### Progress
- Work through every task and phase sequentially — do not skip or reorder
- Do not stop until every task is marked complete
- If a step is blocked by an unresolved Open Question, surface it to the user and wait for an answer before proceeding
- Prefer editing existing files over creating new ones

### Type Safety
- Never use `any` or `unknown` types — always use precise TypeScript types or generics
- After every file change that touches TypeScript, run `npx tsc` and fix all errors before moving to the next step
- After every Python change, run `ruff check` and fix before continuing; run `test_house_import.py` if the scan-to-threejs scripts changed

### Tests
- Write tests for every non-trivial function, hook, component, and service — tests are not optional
- Write tests alongside the implementation, not after — each task that creates logic should include its test before moving to the next task
- Test behavior, not implementation — assert on outputs and side effects, not internal state
- Cover the unhappy path: error states, empty states, boundary conditions, and invalid inputs
- For async code, test loading states and failure modes explicitly
- Mock at the boundary closest to external systems (network, filesystem, GPU/WebGL) — do not mock your own code
- Visual changes to a room are verified with the scan-to-threejs matched-camera comparison, not unit tests

### Code Quality
- **Prefer pure functions** — functions that take inputs and return outputs with no side effects are easier to test, reason about, and reuse; reach for them first before writing stateful or effectful code
- **Single responsibility** — each function, component, and module does one thing; if you need to write "and" to describe what it does, split it
- **Explicit over implicit** — name things clearly and completely; avoid abbreviations, single-letter variables (except loop indices), and vague names like `data`, `info`, `helper`, `util`, `manager`
- **Flat over nested** — use early returns and guard clauses to avoid deep nesting; aim for a maximum of 2 levels of indentation in function bodies
- **Small functions** — if a function body exceeds ~30 lines, look for a natural split; long functions are a symptom of mixed concerns
- **No premature abstraction** — do not create a helper, hook, or utility until the same logic appears in at least two places; three is better

### Comments and Documentation
- Do not add comments that restate what the code does — the code is the documentation
- Add a comment only when the *why* is not evident from the code itself (e.g. a non-obvious algorithm choice, a known API quirk, a deliberate performance trade-off)
- No JSDoc on internal functions — JSDoc is for public library APIs, not application code
- No TODO comments — if something is incomplete, it is a task in the plan

### Style
- Consistent formatting — match the surrounding file's style for TS (no formatter is configured); run `ruff format` for Python
- Imports ordered: external packages first (`three`, `@dimforge/rapier3d-compat`), then relative imports — separated by blank lines
- No dead code — do not leave commented-out code, unused imports, or unreachable branches

---

## Quality Bar

Before marking any task complete, verify:
- [ ] The code does exactly what the plan specifies — no more, no less
- [ ] Types are precise — no `any`, no unnecessary type assertions
- [ ] Tests exist for all non-trivial logic and cover the unhappy path
- [ ] Pure functions used where state/effects are not required
- [ ] Naming is clear and self-explanatory without comments
- [ ] Typecheck passes with zero errors
- [ ] `npm run build` succeeds and `node --test tools/*.test.mjs` passes
