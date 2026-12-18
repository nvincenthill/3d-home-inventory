# Method Syntax for Function Props

Use method syntax — not arrow function syntax — for function props in `type` and `interface` definitions.

## Forbidden
```ts
type Props = {
  onClose: () => void
  onSelect: (id: string) => void
  onUpdate: (id: string, data: Data) => Promise<void>
}
```

## Required
```ts
type Props = {
  onClose(): void
  onSelect(id: string): void
  onUpdate(id: string, data: Data): Promise<void>
}
```

## Why
Method syntax reads like the rest of an interface's members and keeps callback-bearing option objects consistent across the codebase.

## Exception
Standalone type aliases for function types (not props) may use arrow syntax:
```ts
type Handler = (event: MouseEvent) => void  // fine — not a prop definition
```
