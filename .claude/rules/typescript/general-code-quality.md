# General TypeScript Code Quality

## Types
- Use `type` for unions, mapped types, and function signatures
- Use `interface` for object shapes intended for extension
- Prefer string literal unions over `enum`:
  ```ts
  type Status = 'queued' | 'running' | 'succeeded' | 'failed'  // ✅
  enum Status { Queued = 'queued', ... }  // ❌
  ```
- Use generics to make hooks, utilities, and components reusable rather than duplicating logic

## Nullish handling
- Use `??` (nullish coalescing) when `0` or `''` are valid values:
  ```ts
  const page = input.page ?? 1     // ✅
  const page = input.page || 1     // ❌ — treats 0 as missing
  ```
- Use optional chaining `?.` over manual null checks where possible

## Magic values
Extract repeated literals to named constants:
```ts
const MAX_RETRY_ATTEMPTS = 3   // ✅
if (attempts > 3) { ... }      // ❌
```

## Structural overlap
If two types share structure, extract a shared base type:
```ts
type BaseSignal = { ticker: string; rationale: string }
type EquitySignal = BaseSignal & { direction: 'bullish' | 'bearish' }
```

## Function signatures
Annotate function signatures explicitly — parameters and return types — before implementing the body. This guides implementation and prevents accidental widening.

## Self-contained modules
Files should be runnable and testable independently. Avoid hidden dependencies on global state or module-level side effects.
