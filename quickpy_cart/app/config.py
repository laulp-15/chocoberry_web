"""Configuration loading for QuickPy Cart.

Reads business parameters and connection settings from environment
variables. Secrets are never written to logs or source code.
"""

import os
from dataclasses import dataclass

@dataclass(frozen=True)
class Settings:
    backend_url: str
    service_key: str
    reminder_1_hours: float = 2
    reminder_2_hours: float = 72
    reminder_3_hours: float = 120
    send_start_hour: int = 8
    send_end_hour: int = 20
    daily_email_limit: int = 200
    cart_retention_days: int = 14

def _required(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        raise ValueError(f"Falta la variable de entorno obligatoria {name}")
    return value

def _int_env(name: str, default: int) -> int:
    raw = os.environ.get(name)
    if raw is None or raw.strip() == "":
        return default
    return int(raw.strip())

def _float_env(name: str, default: float) -> float:
    raw = os.environ.get(name)
    if raw is None or raw.strip() == "":
        return default
    return float(raw.strip())

def load_settings() -> Settings:
    """Build Settings from environment variables, validating required ones."""
    backend_url = _required("QUICKPY_BACKEND_URL").rstrip("/")
    service_key = _required("QUICKPY_SERVICE_KEY")

    return Settings(
        backend_url=backend_url,
        service_key=service_key,
        reminder_1_hours=_float_env("REMINDER_1_HOURS", 2),
        reminder_2_hours=_float_env("REMINDER_2_HOURS", 72),
        reminder_3_hours=_float_env("REMINDER_3_HOURS", 120),
        send_start_hour=_int_env("SEND_START_HOUR", 8),
        send_end_hour=_int_env("SEND_END_HOUR", 20),
        daily_email_limit=_int_env("DAILY_EMAIL_LIMIT", 200),
        cart_retention_days=_int_env("CART_RETENTION_DAYS", 14),
    )