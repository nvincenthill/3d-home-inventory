# No `any` Types

Never use `any` — implicit or explicit — in TypeScript.

## Forbidden patterns
```ts
const x: any = value
const fn = (x: any): any => x
let items: Array<any>
let map: Record<string, any>
value as any
<any>value
Promise<any>
```

## Use instead

**Precise types or generics:**
```ts
const fn = <T>(x: T): T => x
```

**`unknown` + narrowing for truly unknown input:**
```ts
function handle(value: unknown) {
  if (typeof value === 'string') {
    return value.toUpperCase()
  }
}
```

**Typed containers:**
```ts
let items: string[]
let map: Record<string, unknown>
let map: Record<string, User>
```

**Type guard for external/parsed data:**
```ts
function isUser(v: unknown): v is User {
  return typeof v === 'object' && v !== null && 'id' in v
}
```

The only tolerable `any` is in third-party type declarations you do not control.
