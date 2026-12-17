# Python: Prefer f-strings

Use f-strings for string interpolation. Do not use `%`-formatting or `.format()` on string literals.

## Examples

```python
# ❌ Old-style % formatting
"Hello, %s" % name
"x=%d, y=%d" % (x, y)

# ❌ .format() on string literals
"Hello, {}".format(name)
"x={x}, y={y}".format(x=x, y=y)

# ✅ f-strings
f"Hello, {name}"
f"x={x}, y={y}"
```

## f-string features

```python
# Repr for debugging
f"value={value!r}"

# Format specs
f"pct={pct:.2%}"
f"price={price:.2f}"
f"n={n:,}"

# Expressions
f"total={a + b}"
f"upper={name.upper()}"
```

## Exceptions

`.format()` is acceptable when:
- Building template strings stored separately from their values
- The format string is not a literal (e.g., loaded from config)
