# File Naming Conventions

## `.tsx` and `.ts` files — kebab-case

All TypeScript source files use kebab-case filenames.

```
✅ camera-depth.ts
✅ wall-overlaps.ts
✅ knolling-pack.ts

❌ CameraDepth.ts       (PascalCase)
❌ wallOverlaps.ts      (camelCase)
❌ knolling_pack.ts     (snake_case)
```

**Class names inside the file remain PascalCase** — only the filename is kebab-case:
```ts
// file: hull-cache.ts
export class HullCache { ... }
```

## Directories — kebab-case
```
✅ packages/room-runtime/
✅ apps/room-viewer/src/inventory/
❌ packages/RoomRuntime/
```

## When renaming
Update all import statements that reference the old filename. TypeScript's `forceConsistentCasingInFileNames` will catch casing mismatches on case-sensitive filesystems.
