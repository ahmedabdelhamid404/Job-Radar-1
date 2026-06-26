from datetime import datetime
from typing import Any
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError


def user_current_hour(user: dict[str, Any], now_utc: datetime | None = None) -> int:
    now = now_utc or datetime.utcnow()
    timezone = str(user.get("timezone") or "Africa/Cairo")
    try:
        local_time = now.replace(tzinfo=ZoneInfo("UTC")).astimezone(
            ZoneInfo(timezone)
        )
    except ZoneInfoNotFoundError:
        local_time = now.replace(tzinfo=ZoneInfo("UTC")).astimezone(
            ZoneInfo("Africa/Cairo")
        )
    return local_time.hour


def telegram_due(user: dict[str, Any], now_utc: datetime | None = None) -> bool:
    telegram = ((user.get("alerts") or {}).get("telegram") or {})
    if not telegram.get("enabled"):
        return False

    send_hours = telegram.get("sendHours") or []
    try:
        normalized_hours = {int(hour) for hour in send_hours}
    except (TypeError, ValueError):
        normalized_hours = set()

    return user_current_hour(user, now_utc) in normalized_hours


def has_enabled_sources(user: dict[str, Any]) -> bool:
    sources = user.get("sources") or {}
    return any(
        isinstance(source, dict) and bool(source.get("enabled"))
        for source in sources.values()
    )
