---
name: plan
description: Create or update a plan file for a feature, component, or architectural decision. Reads the codebase before writing. Surfaces all conflicts, ambiguities, and assumptions before producing any output. Only ever writes .md files.
argument-hint: [feature-or-component-name]
disable-model-invocation: false
---

Create or update a plan file for: $ARGUMENTS

**HARD RULE: This command only ever reads or writes `.md` files. Never create, edit, or delete source code.**

---

## Phase 1 — Understand the request

Parse the user's description into:
- **What** they want to build or change
- **Why** (inferred from context if not stated)
- **Scope** — new feature, change to existing component, cross-cutting concern, etc.

If the scope is unclear, ask one focused clarifying question before proceeding — do not ask multiple questions at once.

---

## Phase 2 — Read the codebase

Before writing a single line of the plan, explore the actual codebase to ground the plan in reality. Do not plan from memory or assumptions.

Read in this order:
1. All existing plan files in `plans/` — understand what has already been decided
2. The `CLAUDE.md` project rules
3. Source files directly relevant to the feature being planned:
   - If it touches the viewer, read `apps/room-viewer/` (entry points, `src/`, `vite.config.ts`)
   - If it touches rendering, materials, lighting or walls, read `packages/room-runtime/`
   - If it touches physics, the player or interaction, read `packages/room-physics/`
   - If it touches a room scene, read `demos/index.ts` and the relevant `demos/<room>/`
   - If it touches scanning or reconstruction, read `.agents/skills/scan-to-threejs/` (SKILL.md, references, scripts)
4. Config files that constrain the plan (`tsconfig.json`, `package.json`, `apps/room-viewer/vite.config.ts`, `.github/workflows/check.yml`)

Use Glob to discover file structure. Use Read to read individual files. Use Grep to find usages of relevant patterns. Read before concluding anything about the codebase.

---

## Phase 3 — Surface conflicts and questions

After reading, identify every point where:
- The user's request conflicts with an existing plan or decision
- The user's request requires an architectural decision not yet made
- The user's request has ambiguities that would affect implementation
- Your understanding of the user's intent might differ from what they wrote
- An assumption you're making might be wrong

List every conflict and question explicitly. Do not silently resolve ambiguities — raise them.

Present these to the user as a numbered list before writing the plan:

```
Before writing the plan, I found the following questions and conflicts:

1. [Conflict] knolling.md keeps inventory keys on every mesh, but batching merges meshes. Should batched parts keep their keys?
2. [Question] Should this helper live in `packages/room-runtime/` so demo scenes can share it, or stay inside `apps/room-viewer/src/`?
3. [Assumption I'm making] I'm treating this as viewer-only, not part of the play.html playground — is that correct?
```

Wait for the user to respond before writing the plan. If the user says "proceed" or confirms the assumptions are fine, continue with those assumptions documented explicitly.

---

## Phase 4 — Write the plan

Write or update `plans/<name>.md` using this structure. Omit sections that are genuinely not applicable — do not pad with empty sections.

```markdown
# <Feature or Component Name>

## Overview
One short paragraph: what this is, why it exists, and how it fits into the system.

## Goals
- Specific, testable outcomes this plan achieves

## Non-Goals
- Explicit things this plan does NOT do (prevents scope creep)

## Depends On
- Links to other plan files this plan builds on (e.g. [knolling.md](./knolling.md))

## Codebase Findings
What was found in the actual source files that shaped this plan. Call out:
- Existing patterns this plan follows
- Existing code this plan modifies
- Gaps or inconsistencies discovered during reading

## Architecture
High-level design: data flow, component hierarchy, key decisions, and the reasoning behind them.

## API / Interface
Public interface: exported functions, classes, option objects and URL parameters. Use actual TypeScript types from the codebase, not placeholders.

## Data Model
New or modified TypeScript types, room/scan file formats, or JSON schemas. Reference existing models from the codebase.

## File Changes
Explicit list of every file that will be created or modified:
- `path/to/file.ts` — created — reason
- `path/to/other.ts` — modified — what changes

## Implementation Plan
Ordered steps. Each step must be atomic and verifiable. Steps that touch TypeScript must be followed by a typecheck step.

1.
2.
3.

## Assumptions
Explicit list of assumptions made to resolve ambiguities. Each one is a potential source of rework if wrong.

## Open Questions
Questions that remain unresolved after user review. Do not leave real blockers here — only defer genuine unknowns.

## Status
Draft
```

---

## Phase 5 — Update the index

After writing the plan file:
1. Add or update the entry in `plans/README.md`
2. If this plan resolves an open question in another plan file, update that file to strike through the question and note the resolution

---

## Rules
- Never write, edit, or delete source code files
- Never make assumptions silently — surface them in Phase 3
- Base every architectural claim on what was actually read from the codebase
- Use real types and file paths from the codebase, not generic placeholders
- If the codebase is empty or a section doesn't exist yet, say so explicitly in Codebase Findings
- Keep the plan minimal — do not add features or scope the user did not ask for
