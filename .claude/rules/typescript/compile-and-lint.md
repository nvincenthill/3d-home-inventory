# Always Typecheck After Edits

After any TypeScript change, run the typecheck before considering the task complete. Do not move to the next task until it passes clean.

## Commands
```bash
npx tsc          # typecheck only (tsconfig sets noEmit)
npm run build    # typecheck + production vite build, as CI runs it
```

This project has no linter configured. Do not add one unless asked.

## Acceptance criteria
- `npx tsc` exits 0 with zero errors
- `npm run build` succeeds before a change is considered done

If it fails: fix the errors, do not skip or suppress them. Do not add `// @ts-ignore`, `// @ts-expect-error`, or `/* eslint-disable */` to silence errors — fix the underlying issue.

## Avoiding duplicate processes
Before starting a new typecheck, check whether one is already running:
```bash
ps aux | grep -E "(tsc|vite)" | grep -v grep
```
If a watcher or dev server is already running, let it pick up the file change rather than starting a second process.
