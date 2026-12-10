import pytest

from app.config import load_settings

_ENV_VARS = [
    "QUICKPY_BACKEND_URL",
    "QUICKPY_SERVICE_KEY",
    "REMINDER_1_HOURS",
    "REMINDER_2_HOURS",
    "REMINDER_3_HOURS",
    "SEND_START_HOUR",
    "SEND_END_HOUR",
    "DAILY_EMAIL_LIMIT",
    "CART_RETENTION_DAYS",
]


@pytest.fixture(autouse=True)
def clean_env(monkeypatch):
    for name in _ENV_VARS:
        monkeypatch.delenv(name, raising=False)


def test_load_settings_reads_environment(monkeypatch):
    monkeypatch.setenv("QUICKPY_BACKEND_URL", "https://api.example.com/")
    monkeypatch.setenv("QUICKPY_SERVICE_KEY", "test-service-key")
    monkeypatch.setenv("REMINDER_1_HOURS", "2")
    monkeypatch.setenv("REMINDER_2_HOURS", "72")
    monkeypatch.setenv("REMINDER_3_HOURS", "120")
    monkeypatch.setenv("SEND_START_HOUR", "8")
    monkeypatch.setenv("SEND_END_HOUR", "20")
    monkeypatch.setenv("DAILY_EMAIL_LIMIT", "200")
    monkeypatch.setenv("CART_RETENTION_DAYS", "14")

    settings = load_settings()

    assert settings.backend_url == "https://api.example.com"
    assert settings.service_key == "test-service-key"
    assert settings.reminder_1_hours == 2
    assert settings.reminder_2_hours == 72
    assert settings.reminder_3_hours == 120
    assert settings.send_start_hour == 8
    assert settings.send_end_hour == 20
    assert settings.daily_email_limit == 200
    assert settings.cart_retention_days == 14


def test_load_settings_applies_defaults(monkeypatch):
    monkeypatch.setenv("QUICKPY_BACKEND_URL", "https://api.example.com")
    monkeypatch.setenv("QUICKPY_SERVICE_KEY", "test-service-key")

    settings = load_settings()

    assert settings.reminder_1_hours == 2
    assert settings.reminder_2_hours == 72
    assert settings.reminder_3_hours == 120
    assert settings.send_start_hour == 8
    assert settings.send_end_hour == 20
    assert settings.daily_email_limit == 200
    assert settings.cart_retention_days == 14


def test_load_settings_fails_without_service_key(monkeypatch):
    monkeypatch.setenv("QUICKPY_BACKEND_URL", "https://api.example.com")

    with pytest.raises(ValueError, match="QUICKPY_SERVICE_KEY"):
        load_settings()


def test_load_settings_fails_without_backend_url(monkeypatch):
    monkeypatch.setenv("QUICKPY_SERVICE_KEY", "test-service-key")

    with pytest.raises(ValueError, match="QUICKPY_BACKEND_URL"):
        load_settings()
