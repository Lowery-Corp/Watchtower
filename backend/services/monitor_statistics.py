from datetime import datetime, timezone
from typing import Any


def build_monitor_statistics(
    monitor: dict[str, Any],
    *,
    start: datetime | None = None,
    end: datetime | None = None,
) -> dict[str, Any]:
    history = monitor.get("status_history", [])
    start_ts = start.timestamp() if start else None
    end_ts = end.timestamp() if end else None
    selected = [
        entry for entry in history
        if (start_ts is None or entry.get("timestamp", 0) >= start_ts)
        and (end_ts is None or entry.get("timestamp", 0) <= end_ts)
    ]
    successful = sum(1 for entry in selected if entry.get("status") is True)
    total = len(selected)
    timestamps = [entry.get("timestamp") for entry in selected if entry.get("timestamp") is not None]
    return {
        "current_status": "up" if monitor.get("status") is True else "down",
        "total_checks": total,
        "successful_checks": successful,
        "failed_checks": total - successful,
        "uptime_percentage": round((successful / total) * 100, 2) if total else 0.0,
        "first_check_at": datetime.fromtimestamp(min(timestamps), timezone.utc).isoformat() if timestamps else None,
        "last_check_at": datetime.fromtimestamp(max(timestamps), timezone.utc).isoformat() if timestamps else None,
    }
