# Comment Style

Comments explain the **why**, not the **what**. Self-documenting code removes the need for comments that simply narrate what the code does.

## Do add comments for

- Business logic reasoning that isn't obvious from the code
- Complex algorithms or non-obvious implementation decisions
- Workarounds for external limitations (library bugs, API quirks)
- Performance or security trade-offs

## Do not add comments for

- What the code does (the code should speak for itself)
- Obvious variable assignments or function calls
- Implementation narration ("Added this to handle X", "Changed from Y to Z")
- References to the development process, prompts, or tickets

## Examples

```typescript
// ❌ Explains "what" — the code already says this
// Loop through users and set status
users.forEach((user) => {
  user.status = 'active'
})

// ✅ Explains "why"
// Restore access for all users after the maintenance window
users.forEach((user) => {
  user.status = 'active'
})
```

```typescript
// ❌ Obvious
const currentUser = getCurrentUser()
// Check if admin
if (currentUser.isAdmin) {
  allowAccess()
}

// ✅ Non-obvious reasoning
const currentUser = getCurrentUser()
// Admin users bypass rate limiting to support emergency operations
if (currentUser.isAdmin) {
  allowAccess()
}
```

## Applies to
TypeScript, TSX, Python, and all other languages in this project.
