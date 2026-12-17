# TypeScript Rules

## No `as` type assertions

Never use TypeScript `as` assertions or type casting.

**Forbidden:**
```ts
const user = data as User
const el = document.getElementById('root') as HTMLDivElement
const count = value as unknown as number
```

**Why:** `as` silences the type checker without verifying anything at runtime. It papers over real type errors and makes bugs invisible.

**Instead, use:**

1. **Type guards** — narrow the type with a runtime check
```ts
function isUser(value: unknown): value is User {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof (value as Record<string, unknown>).id === 'string'
  )
}

if (isUser(data)) {
  // data is User here
}
```

2. **`satisfies`** — validate shape without widening or asserting
```ts
const config = {
  url: 'https://example.com',
  timeout: 3000,
} satisfies Config
```

3. **Proper return types and generics** — type the source, not the destination
```ts
// Instead of: const result = await fetch(...).then(r => r.json()) as Article
async function fetchArticle(id: string): Promise<Article> {
  const res = await fetch(`/v1/articles/${id}`)
  if (!res.ok) throw new Error(`Failed to fetch article ${id}`)
  return res.json() as Promise<Article> // only acceptable at network boundary with validation below
}
```

4. **Zod or manual validation at network boundaries** — parse external data explicitly rather than asserting
```ts
import { z } from 'zod'

const ArticleSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  published_at: z.string().datetime(),
})

const article = ArticleSchema.parse(await res.json()) // throws if shape is wrong
```

**The only tolerable exception:** `as` inside a type guard function body where you are mid-narrowing a partially known `unknown` shape, and only to access a property to continue narrowing — never to assert the final type.
