# No Nested Ternaries

A single ternary is fine. Nesting ternaries is forbidden.

## Forbidden
```ts
const x = flag ? (ready ? 'go' : 'wait') : 'stop'
const label = a ? b ? 'x' : 'y' : 'z'
```

## Use instead

**Early returns:**
```ts
function getLabel(flag: boolean, ready: boolean): string {
  if (!flag) return 'stop'
  return ready ? 'go' : 'wait'
}
```

**Named intermediate variable:**
```ts
const innerResult = ready ? 'go' : 'wait'
const x = flag ? innerResult : 'stop'
```

**`if/else` block:**
```ts
let x: string
if (flag) {
  x = ready ? 'go' : 'wait'
} else {
  x = 'stop'
}
```

If you need more than one level of branching, extract a function with early returns.
