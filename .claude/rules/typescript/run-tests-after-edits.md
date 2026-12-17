# Run Tests After Edits

After any logic change, run the test suite. Do not consider a task complete until tests pass.

## Commands
```bash
node --test tools/*.test.mjs                                         # TypeScript logic (loaded through vite's runnerImport)
python3 .agents/skills/scan-to-threejs/scripts/test_house_import.py  # after changes to the skill's Python scripts
```

## Acceptance criteria
- All tests pass (exit code 0)
- No regressions in existing tests

## If tests fail
- **Refactor**: if the intended behavior did not change, fix the implementation until existing tests pass
- **Update tests**: if the intended behavior genuinely changed, update the affected tests and/or add new ones to cover the new behavior

Do not delete tests to make them pass. Do not add `.skip` or `.only` and leave it committed.

## When to add new tests
- Every new function or module with non-trivial logic needs a test
- Write the test alongside the implementation, not after
- Cover at minimum: the happy path, one error/empty state, and one boundary condition
- Rendering output is checked visually (matched-camera comparisons), not with unit tests
