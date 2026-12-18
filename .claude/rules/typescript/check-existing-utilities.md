# Check Existing Utilities Before Creating New Ones

Before writing a new helper function or utility, search the codebase for an existing implementation.

## Before implementing any utility

1. Search the shared packages for existing helpers:
   - `packages/room-runtime/helpers.ts` — general scene helpers
   - `packages/room-runtime/` — materials, lighting, walls, batching, disposal, rendering, shared `types.ts`
   - `packages/room-physics/` — physics, player, interaction, tagging, audio
   - `apps/room-viewer/src/` — viewer-only logic (layout, knolling, inventory)
   - `three/addons/` — Three.js often already ships what you need

2. Use Grep to search for similar logic by keyword before writing new code.

3. If a utility exists: import and use it. Do not duplicate it.

4. If a new utility is needed:
   - Add it to the most appropriate existing file in `packages/`
   - If no file fits, create a new file with a clear, specific name (e.g. `wall-overlaps.ts`, not `helpers2.ts` or `utils.ts`)
   - Export it explicitly

## Forbidden
```ts
// Inside a demo scene
function makeBox(size: V3, center: V3, material: Material) { ... }   // already box() in packages/room-runtime/helpers.ts
```

## Required
```ts
import { box } from '../../packages/room-runtime/helpers'
```

Keeping shared logic in `packages/` makes it testable, discoverable, and reusable across demo scenes and the viewer.
