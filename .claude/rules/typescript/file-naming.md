# File Naming Conventions

## `.tsx` and `.ts` files — kebab-case

All TypeScript source files use kebab-case filenames.

```
✅ article-row.tsx
✅ signal-panel.tsx
✅ use-trade-signals.ts
✅ query-client.ts

❌ ArticleRow.tsx       (PascalCase)
❌ signalPanel.tsx      (camelCase)
❌ signal_panel.tsx     (snake_case)
```

**Component names inside the file remain PascalCase** — only the filename is kebab-case:
```tsx
// file: article-row.tsx
export function ArticleRow() { ... }
```

## Directories — kebab-case
```
✅ components/signal-panel/
✅ lib/hooks/
❌ components/SignalPanel/
```

## When renaming
Update all import statements that reference the old filename. TypeScript's `forceConsistentCasingInFileNames` will catch casing mismatches on case-sensitive filesystems.
