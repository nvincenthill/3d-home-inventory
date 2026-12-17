# Python Modern Style

Use Python 3.9+ type annotation syntax. Do not import container types or union types from `typing` when built-in equivalents exist.

## Type annotations

```python
# ❌ Old — pre-3.9
from typing import Optional, List, Dict, Set, Tuple, Union

def get_user(user_id: Optional[str]) -> Optional[Dict[str, List[str]]]:
    ...

def parse(data: Union[str, Tuple[int, int]]) -> bool:
    ...

# ✅ Modern — Python 3.9+
def get_user(user_id: str | None) -> dict[str, list[str]] | None:
    ...

def parse(data: str | tuple[int, int]) -> bool:
    ...
```

| Old | Modern |
|-----|--------|
| `Optional[X]` | `X \| None` |
| `Union[X, Y]` | `X \| Y` |
| `List[X]` | `list[X]` |
| `Dict[K, V]` | `dict[K, V]` |
| `Set[X]` | `set[X]` |
| `Tuple[X, Y]` | `tuple[X, Y]` |

## Still import from `typing` when needed

- `Callable`, `Protocol`, `TypeVar`, `Generic`, `TypeAlias`
- `Any` (use sparingly)
- Forward references and complex type aliases

## Import organization

Place all imports at the top of the file, after any module docstring:

1. Standard library
2. Third-party packages
3. Local modules

Do not place imports inside functions unless unavoidable (circular import workaround).
