# Prefer Flex Gap Over Margin for Spacing

Use a parent container with `display: flex`/`grid` and `gap` to space siblings. Do not add margins to individual children to push them apart.

## Forbidden
```css
.toolbar button { margin-right: 8px; }
.toolbar button:last-child { margin-right: 0; }
```

## Required
```css
.toolbar {
  display: flex;
  gap: 8px;
}
```

## Why
- Spacing is a layout concern that belongs on the container, not the child
- `gap` works correctly with wrapping, direction changes, and media queries without per-child overrides
- Removes the need for "last child no margin" hacks

## When margin is appropriate
- Spacing between a component and its surrounding layout context
- Internal padding within a component (`padding`)
- One-off offsets that are genuinely not sibling spacing
