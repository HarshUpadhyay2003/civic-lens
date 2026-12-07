import logging
from datetime import datetime, timezone
from typing import Optional
from sqlalchemy.orm import Session
from sqlalchemy import select, func

from app.core.config import get_settings
from app.models.admin import RateLimitEvent
from app.models.report import ReportMedia

logger = logging.getLogger(__name__)
settings = get_settings()

# In-memory backup counters for test suites and isolated execution
_in_memory_counters: dict[str, int] = {
    "class_a": 0,
    "class_b": 0,
}


def _get_current_utc_month_window() -> tuple[str, datetime, datetime]:
    now = datetime.now(timezone.utc)
    month_key = now.strftime("%Y-%m")
    window_start = datetime(now.year, now.month, 1, 0, 0, 0, tzinfo=timezone.utc)
    if now.month == 12:
        window_end = datetime(now.year + 1, 1, 1, 0, 0, 0, tzinfo=timezone.utc)
    else:
        window_end = datetime(now.year, now.month + 1, 1, 0, 0, 0, tzinfo=timezone.utc)
    return month_key, window_start, window_end


def get_total_storage_bytes(db: Optional[Session]) -> int:
    """Returns total stored bytes recorded in report_media."""
    if db is None:
        return 0
    try:
        stmt = select(func.coalesce(func.sum(ReportMedia.size_bytes), 0))
        return int(db.scalar(stmt) or 0)
    except Exception as exc:
        logger.warning("Could not query total storage bytes from DB: %s", exc)
        return 0


def get_monthly_class_a_count(db: Optional[Session]) -> int:
    """Returns current month Class A (writes/puts) count."""
    month_key, window_start, _ = _get_current_utc_month_window()
    db_count = 0
    if db is not None:
        try:
            stmt = select(func.coalesce(func.sum(RateLimitEvent.hits), 0)).where(
                RateLimitEvent.action == "r2_class_a",
                RateLimitEvent.window_start >= window_start,
            )
            db_count = int(db.scalar(stmt) or 0)
        except Exception as exc:
            logger.warning("Could not query Class A counter from DB: %s", exc)

    mem_count = _in_memory_counters.get(f"class_a_{month_key}", _in_memory_counters["class_a"])
    return max(db_count, mem_count)


def increment_monthly_class_a(db: Optional[Session], count: int = 1) -> int:
    """Increments current month Class A counter."""
    month_key, window_start, window_end = _get_current_utc_month_window()
    _in_memory_counters[f"class_a_{month_key}"] = (
        _in_memory_counters.get(f"class_a_{month_key}", _in_memory_counters["class_a"]) + count
    )

    if db is not None:
        try:
            stmt = select(RateLimitEvent).where(
                RateLimitEvent.action == "r2_class_a",
                RateLimitEvent.identifier_hash == f"r2_usage_{month_key}",
                RateLimitEvent.window_start == window_start,
            )
            event = db.scalars(stmt).first()
            if event:
                event.hits += count
            else:
                event = RateLimitEvent(
                    identifier_hash=f"r2_usage_{month_key}",
                    action="r2_class_a",
                    hits=count,
                    window_start=window_start,
                    window_end=window_end,
                )
                db.add(event)
            db.commit()
            return event.hits
        except Exception as exc:
            logger.warning("Could not persist Class A increment to DB: %s", exc)

    return _in_memory_counters[f"class_a_{month_key}"]


def get_monthly_class_b_count(db: Optional[Session]) -> int:
    """Returns current month Class B (reads/gets) count."""
    month_key, window_start, _ = _get_current_utc_month_window()
    db_count = 0
    if db is not None:
        try:
            stmt = select(func.coalesce(func.sum(RateLimitEvent.hits), 0)).where(
                RateLimitEvent.action == "r2_class_b",
                RateLimitEvent.window_start >= window_start,
            )
            db_count = int(db.scalar(stmt) or 0)
        except Exception as exc:
            logger.warning("Could not query Class B counter from DB: %s", exc)

    mem_count = _in_memory_counters.get(f"class_b_{month_key}", _in_memory_counters["class_b"])
    return max(db_count, mem_count)


def increment_monthly_class_b(db: Optional[Session], count: int = 1) -> int:
    """Increments current month Class B counter."""
    month_key, window_start, window_end = _get_current_utc_month_window()
    _in_memory_counters[f"class_b_{month_key}"] = (
        _in_memory_counters.get(f"class_b_{month_key}", _in_memory_counters["class_b"]) + count
    )

    if db is not None:
        try:
            stmt = select(RateLimitEvent).where(
                RateLimitEvent.action == "r2_class_b",
                RateLimitEvent.identifier_hash == f"r2_usage_{month_key}",
                RateLimitEvent.window_start == window_start,
            )
            event = db.scalars(stmt).first()
            if event:
                event.hits += count
            else:
                event = RateLimitEvent(
                    identifier_hash=f"r2_usage_{month_key}",
                    action="r2_class_b",
                    hits=count,
                    window_start=window_start,
                    window_end=window_end,
                )
                db.add(event)
            db.commit()
            return event.hits
        except Exception as exc:
            logger.warning("Could not persist Class B increment to DB: %s", exc)

    return _in_memory_counters[f"class_b_{month_key}"]


def reset_in_memory_counters() -> None:
    """Resets memory counters for testing."""
    _in_memory_counters.clear()
    _in_memory_counters["class_a"] = 0
    _in_memory_counters["class_b"] = 0
