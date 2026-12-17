# Prefer Spread Over Mutating Array Methods

Never mutate arrays. Use spread and functional methods to produce new arrays.

## Forbidden
```ts
arr.push(item)
arr.unshift(item)
arr.splice(index, 0, item)
arr.pop()
arr.shift()
```

## Use instead

| Operation | Instead of | Use |
|---|---|---|
| Add to end | `arr.push(x)` | `[...arr, x]` |
| Add to start | `arr.unshift(x)` | `[x, ...arr]` |
| Insert at index | `arr.splice(i, 0, x)` | `[...arr.slice(0, i), x, ...arr.slice(i)]` |
| Remove by index | `arr.splice(i, 1)` | `arr.filter((_, j) => j !== i)` |
| Remove by value | `arr.splice(arr.indexOf(x), 1)` | `arr.filter(v => v !== x)` |
| Update by condition | mutate in loop | `arr.map(v => v.id === id ? updated : v)` |
| Combine | `arr.push(...b)` | `[...arr, ...b]` or `arr.concat(b)` |
| Sort | `arr.sort(fn)` | `[...arr].sort(fn)` |
| Reverse | `arr.reverse()` | `[...arr].reverse()` |

**Loop → functional:**
```ts
// Bad
const result: Item[] = []
for (const item of items) {
  if (item.active) result.push(item)
}

// Good
const result = items.filter(item => item.active)
```
