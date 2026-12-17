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
Method syntax prevents Next.js serialization warnings when passing functions across the server/client boundary in `'use client'` components, and is consistent with TypeScript interface conventions.

## Exception
Standalone type aliases for function types (not props) may use arrow syntax:
```ts
type Handler = (event: MouseEvent) => void  // fine — not a prop definition
```
