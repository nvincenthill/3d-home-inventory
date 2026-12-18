---
name: todo
description: Decompose a plan file into a detailed, phased, atomic todo list and append it to the plan. Reads source files to assess current state before generating tasks. Only ever writes .md files.
argument-hint: [plan-name]
disable-model-invocation: false
---

Generate a detailed todo list for: $ARGUMENTS

**HARD RULE: This command only ever reads or writes `.md` files. Never create, edit, or delete source code.**

---

## Phase 1 — Read everything relevant

Before generating any tasks, read:
1. The target plan file in `plans/<name>.md` in full
2. All other plan files in `plans/` that the target plan depends on (check its `Depends On` section)
3. Any source files referenced in the plan's **File Changes** or **Architecture** sections
4. `plans/README.md` to understand the full system context
5. `CLAUDE.md` for project-wide conventions

Do not generate tasks based on the plan text alone — cross-reference source files to know what already exists, what is partially done, and what is net-new.

---

## Phase 2 — Assess current state

After reading, determine:
- What in the plan's Implementation Plan is already done (source files exist and match the plan)
- What is partially done (file exists but is incomplete or differs from the plan)
- What is entirely net-new (nothing exists yet)

Note this in a short **Current State** preamble before the task list.

---

## Phase 3 — Generate the todo list

Decompose the plan into phases and atomic tasks. Each task must be:
- **Specific** — names the exact file, function, component, or config to create or change
- **Atomic** — one thing; can be verified done or not done
- **Ordered** — tasks within a phase are in dependency order
- **Verifiable** — has a clear definition of done (e.g. "typecheck passes", "test file exists and is green", "route returns 200")

### Phase structure

Group tasks into logical phases. Use phases from the plan's Implementation Plan as a starting point, but split or merge them based on actual dependencies found in the codebase. Common phase patterns:

- **Setup** — config files, package installs, env vars, directory scaffolding
- **Foundation** — base types, shared utilities in `packages/`, file formats
- **Core implementation** — main feature logic, scene code, viewer UI
- **Integration** — wiring pieces together, hooking into existing systems
- **Tests** — Node tests in `tools/`, Python tests for skill scripts
- **CI / verification** — pipeline steps, final typecheck, build validation

### Task format

```markdown
## Todo — <Plan Name>

### Current State
<2–4 sentences: what already exists, what is partial, what is missing entirely.>

---

### Phase 1: <Phase Name>
- [ ] <Specific task> — <definition of done>
- [ ] <Specific task> — <definition of done>

### Phase 2: <Phase Name>
- [ ] <Specific task> — <definition of done>
- [ ] <Specific task> — <definition of done>

...

### Verification
- [ ] All TypeScript files typecheck with `npx tsc`
- [ ] `npm run build` succeeds
- [ ] All tests pass with `node --test tools/*.test.mjs`
- [ ] Feature works end-to-end in `npm run dev`
```

### Task writing rules
- Name the actual file path, not a vague description: `Create packages/room-runtime/wall-trim.ts` not `Create the helper`
- For TypeScript tasks, include a typecheck task immediately after any batch of new `.ts` files
- When a room or scan file format changes, include a task to update existing data in `demos/` and the scan-to-threejs scripts that read it
- For any new module with logic, include a corresponding test task in the Tests phase
- Do not duplicate tasks already marked done in the plan's Implementation Plan
- If the plan has unresolved Open Questions, add a task to resolve each one before the phase that depends on it

---

## Phase 4 — Append to the plan file

Append the generated `## Todo` section to the bottom of the target plan file, above `## Status`.

Do not replace or modify any existing sections of the plan — only append.

Update `## Status` from `Draft` to `Ready` if all Open Questions are resolved, otherwise leave it as `Draft`.

---

## Rules
- Never write, edit, or delete source code files
- Read source files to assess current state — do not assume the plan reflects reality
- Every task must name a specific file or command, not a vague action
- Tasks must be in dependency order within each phase
- Include a Verification phase in every todo list
