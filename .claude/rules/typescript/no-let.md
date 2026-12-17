# No `let` — Prefer Immutability

Use `const` by default. Never use `var`. Avoid `let` unless a value genuinely must be reassigned (rare).

## Forbidden
```ts
let total = 0
for (let i = 0; i < items.length; i++) {
  total += items[i]
}

var count = 0
```

## Use immutable patterns instead

**Accumulation → `reduce`:**
```ts
const total = items.reduce((sum, item) => sum + item, 0)
```

**Conditional assignment → ternary or early return:**
```ts
const label = isActive ? 'Active' : 'Inactive'
```

**Mutating array operations — avoid these:**
- `.push()` → `[...arr, item]`
- `.unshift()` → `[item, ...arr]`
- `.splice()` → `.filter()` or slice + spread
- `.sort()` → `[...arr].sort(cmp)`
- `.reverse()` → `[...arr].reverse()`
- `++` / `--` → compute a new value

**Objects — use spread:**
```ts
const updated = { ...original, name: 'new' }
```

**TypeScript helpers for enforced immutability:**
```ts
readonly id: string
Readonly<Config>
ReadonlyArray<Item>
as const
```

`let` is acceptable only when the variable crosses a try/catch boundary or a loop that cannot be expressed functionally.
