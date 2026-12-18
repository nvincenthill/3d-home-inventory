# Zero Tolerance for Rule Violations

All rules in `.claude/rules/` are always in effect. There are no optional rules.

They apply to every line you write or change. Code that predates these rules is not a license to repeat its patterns, but do not refactor untouched code to conform unless asked.

## Before any action

1. Read all relevant rule files in `.claude/rules/` before writing code
2. Check for already-running processes before starting new ones:
   ```bash
   ps aux | grep -E "(tsc|vite)" | grep -v grep
   ```
3. Follow established patterns and conventions
4. Verify the typecheck passes after any TypeScript edit

## Absolutely forbidden

- Starting duplicate TypeScript or Vite processes when one is already running
- Using `any` types in TypeScript (see `no-any.md`)
- Using `let` when `const` is possible (see `no-let.md`)
- Using `pnpm` or `yarn` instead of `npm` (see `package-manager.md`)
- Using `as` type assertions (see `no-as-assertions.md`)
- Nested ternaries (see `no-nested-ternary.md`)
- Mutating arrays with push/pop/splice (see `prefer-spread.md`)
- Using margin utilities for sibling spacing instead of flex gap (see `prefer-flex-gap.md`)
- Comments that narrate what the code does instead of explaining why (see `comment-style.md`)
- Skipping the typecheck after edits (see `compile-and-lint.md`)
- Skipping tests after logic changes (see `run-tests-after-edits.md`)
- Duplicating utilities that already exist in `packages/` (see `check-existing-utilities.md`)
- PascalCase or snake_case filenames for TypeScript files (see `file-naming.md`)
- Arrow function syntax for function props in type/interface definitions (see `function-prop-types.md`)
- `%`-formatting or `.format()` for Python string interpolation (see `use-fstrings.md`)
- Pre-3.9 type annotation imports from `typing` when built-ins exist (see `modern-style.md`)
