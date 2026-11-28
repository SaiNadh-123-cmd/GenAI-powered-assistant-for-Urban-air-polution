"""In-memory TTL + LRU cache for AQI data and GenAI action plans."""

import hashlib
import json
import threading
import time
from collections import OrderedDict
from typing import Any, Generic, TypeVar

V = TypeVar("V")


class TTLLRUCache(Generic[V]):
    """Thread-safe in-memory cache with per-entry TTL and LRU eviction."""

    def __init__(self, maxsize: int = 256, default_ttl_seconds: int = 900) -> None:
        """Initialize the cache with maximum capacity and default TTL."""
        self.maxsize = max(1, maxsize)
        self.default_ttl_seconds = max(1, default_ttl_seconds)
        self._store: OrderedDict[str, tuple[float, V]] = OrderedDict()
        self._lock = threading.Lock()

    def get(self, key: str) -> V | None:
        """Fetch an unexpired item and mark it as recently used, or return None."""
        now = time.monotonic()
        with self._lock:
            entry = self._store.get(key)
            if entry is None:
                return None
            expires_at, value = entry
            if now >= expires_at:
                del self._store[key]
                return None
            self._store.move_to_end(key)
            return value

    def set(self, key: str, value: V, ttl_seconds: int | None = None) -> None:
        """Insert or update an item with TTL and evict the oldest entry if full."""
        ttl = self.default_ttl_seconds if ttl_seconds is None else max(1, ttl_seconds)
        expires_at = time.monotonic() + ttl
        with self._lock:
            if key in self._store:
                self._store.move_to_end(key)
            self._store[key] = (expires_at, value)
            while len(self._store) > self.maxsize:
                self._store.popitem(last=False)

    def clear(self) -> None:
        """Remove all cached entries."""
        with self._lock:
            self._store.clear()

    def size(self) -> int:
        """Return the current number of entries (including not-yet-purged expired ones)."""
        with self._lock:
            return len(self._store)


def hash_context(payload: dict[str, Any]) -> str:
    """Create a deterministic SHA-256 hex digest for structured cache keys."""
    serialized = json.dumps(payload, sort_keys=True, separators=(",", ":"), default=str)
    return hashlib.sha256(serialized.encode("utf-8")).hexdigest()


aqi_cache: TTLLRUCache[Any] = TTLLRUCache(maxsize=256, default_ttl_seconds=900)
plan_cache: TTLLRUCache[Any] = TTLLRUCache(maxsize=128, default_ttl_seconds=1800)
