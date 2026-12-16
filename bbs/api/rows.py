from collections.abc import Callable
from typing import Any

from graphql import OperationType
from strawberry import Info


def _in_list(info: Info) -> bool:
    path = info.path
    while path:
        if isinstance(path.key, int):
            return True
        path = path.prev
    return False


def for_row[T](
    info: Info, pk: int, key: Any, *, of_all: Callable[[], dict[int, T]], of_one: Callable[[], T]
) -> T | None:
    """
    What a field of one row is, without a database query for each row of a list.

    In a list, all the rows share what `of_all` returns, by primary key; the key says what it is, with any arguments.
    Elsewhere it would be a waste to fetch it for every row there is, so there it is `of_one`. So it is in mutations
    too, since they can change it along the way.
    """
    if info.operation.operation is not OperationType.QUERY or not _in_list(info):
        return of_one()
    shared = info.context.request.__dict__.setdefault("shared_by_rows", {})
    if key not in shared:
        shared[key] = of_all()
    return shared[key].get(pk)
