from __future__ import annotations

import asyncio
from typing import Awaitable, Callable, TypeVar

T = TypeVar("T")


async def async_retry(
    factory: Callable[[], Awaitable[T]],
    attempts: int = 3,
    delay_ms: int = 500,
    backoff: float = 1.8,
    exceptions: tuple[type[Exception], ...] = (Exception,),
) -> T:
    last_exc: Exception | None = None
    current_delay = delay_ms / 1000.0
    for attempt in range(1, attempts + 1):
        try:
            return await factory()
        except exceptions as exc:
            last_exc = exc
            if attempt >= attempts:
                break
            await asyncio.sleep(current_delay)
            current_delay *= backoff
    raise last_exc or RuntimeError("Retry exhausted without exception")

