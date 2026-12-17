# 3D Model Anything

## Project Overview
Capture a room on an iPhone, then use its geometry and photographs to build an editable Three.js scene with an AI coding agent. See `README.md` for the full picture.

- `apps/room-viewer/` — Vite + Three.js viewer (dollhouse, walking, overhead, wireframe, knolling views) and the `play.html` playground
- `apps/house-capture/` — the iPhone capture app (Swift / Xcode)
- `packages/room-runtime/` — shared rendering, lighting, materials and wall helpers
- `packages/room-physics/` — Rapier physics, player, interaction and tagging
- `demos/` — room scenes; `demos/local/` is private and gitignored
- `.agents/skills/scan-to-threejs/` — the scan-to-threejs agent skill and its Python scripts
- `tools/` — release audit and Node tests

## Architecture
- Plans for each system component and feature live in `/plans/*.md`
- Review relevant plan files before implementing a component

## Rules

Language-specific code quality rules live in `.claude/rules/`. These are always in effect — not optional.

- `.claude/rules/comment-style.md` — comment style (all languages)
- `.claude/rules/typescript/` — TypeScript rules, one file per rule
- `.claude/rules/python/` — Python rules, one file per rule

Always read the relevant rule files before writing code in that language.

---

## Code Conventions
- Keep solutions simple and focused — avoid over-engineering
- No unnecessary comments, docstrings, or type annotations on unchanged code
- Validate at system boundaries only (user input, external APIs, scan files on disk)
- Prefer editing existing files over creating new ones

## Commands
```bash
npm run dev                                                    # viewer on http://127.0.0.1:5188
npm run build                                                  # tsc typecheck + vite build
node --test tools/*.test.mjs                                   # Node tests
python3 .agents/skills/scan-to-threejs/scripts/test_house_import.py   # Python import test
python3 tools/audit-public.py                                  # public release audit (runs in CI)
```

## Workflow
- Use `/plan` to draft and review designs before implementing
- Commit frequently with clear, descriptive messages
- Do not push to remote without explicit user instruction

## Slash Commands
Custom skills live in `.claude/skills/`. Invoke them as CLI slash commands:
- `/plan [feature]` — create or update a plan file, grounded in the actual codebase; surfaces conflicts before writing
- `/todo [plan-name]` — decompose a plan into a phased, atomic todo list appended to the plan file
- `/review-plan [plan-name]` — review an existing plan for completeness, risks, and codebase accuracy
- `/implement [plan-name]` — implement a plan end-to-end, marking each step done as it completes
