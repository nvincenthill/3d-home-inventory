---
name: review-plan
description: Review an existing plan file for clarity, completeness, risks, and unresolved questions before implementation begins. Reads source files to validate claims against the actual codebase.
argument-hint: [plan-name]
disable-model-invocation: false
---

Review the plan: $ARGUMENTS

## What to read
1. The target plan file at `plans/<name>.md` in full
2. All plans listed in its `Depends On` section
3. Source files referenced in `File Changes` or `Architecture` — validate claims against what actually exists
4. `CLAUDE.md` for project conventions

## Evaluation criteria

**1. Clarity**
- Is the goal and scope unambiguous?
- Could two engineers read this and agree on what to build?

**2. Completeness**
- Are API / Interface, Data Model, and File Changes filled in with specifics?
- Are types and file paths real, not placeholders?
- Is the Implementation Plan ordered and atomic?

**3. Codebase accuracy**
- Do the file paths in File Changes actually exist (for modifications) or not exist (for creations)?
- Do the types and interfaces match what's in the codebase?
- Does the plan conflict with any existing plan or source file?

**4. Open Questions**
- Are there unresolved questions that would block implementation?
- Are any assumptions undocumented?

**5. Risks**
- Are there architectural decisions that could cause significant rework later?
- Does the plan introduce coupling or complexity not justified by the requirements?

**6. Scope**
- Does the plan include anything beyond what is needed?
- Are Non-Goals explicit enough to prevent scope creep during implementation?

## Output format

Produce a structured review:

```
## Plan Review — <Plan Name>

### Summary
One sentence verdict: ready to implement / needs changes / blocked.

### Issues
1. [Blocker / Warning / Suggestion] — description and recommended fix

### Codebase Conflicts
List any mismatches between plan claims and actual source files found.

### Recommended changes before implementing
- Specific edit 1
- Specific edit 2
```

If the plan is ready with no changes needed, say so explicitly and briefly.
