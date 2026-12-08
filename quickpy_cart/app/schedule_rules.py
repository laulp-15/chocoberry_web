"""Scheduling rules for QuickPy Cart.

All decisions are made in America/Bogota local time. Stored dates are in
UTC; naive datetimes are treated as UTC before conversion to Bogota.
"""

from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from app.config import Settings, load_settings

BOGOTA = ZoneInfo("America/Bogota")

_REMINDER_FIELDS = {
    1: "reminder_1_hours",
    2: "reminder_2_hours",
    3: "reminder_3_hours",
}


def _to_bogota(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(BOGOTA)


def _resolve_settings(settings: Settings | None) -> Settings:
    return settings if settings is not None else load_settings()


def is_within_send_window(dt: datetime, settings: Settings | None = None) -> bool:
    """Return True only if dt is between the send window hours in Bogota."""
    current = _resolve_settings(settings)
    local = _to_bogota(dt)
    return current.send_start_hour <= local.hour < current.send_end_hour


def next_send_time(dt: datetime, settings: Settings | None = None) -> datetime:
    """Return dt in Bogota if inside the window, otherwise the next opening."""
    current = _resolve_settings(settings)
    local = _to_bogota(dt)

    if local.hour < current.send_start_hour:
        return local.replace(
            hour=current.send_start_hour, minute=0, second=0, microsecond=0
        )

    if local.hour >= current.send_end_hour:
        next_day = local + timedelta(days=1)
        return next_day.replace(
            hour=current.send_start_hour, minute=0, second=0, microsecond=0
        )

    return local


def should_send_reminder(
    cart_age_hours: float,
    reminder_number: int,
    now: datetime,
    settings: Settings | None = None,
) -> bool:
    """Return True if the reminder threshold is met within the send window."""
    field = _REMINDER_FIELDS.get(reminder_number)
    if field is None:
        return False

    current = _resolve_settings(settings)
    threshold = getattr(current, field)
    return cart_age_hours >= threshold and is_within_send_window(now, current)
