from datetime import datetime, timezone
from zoneinfo import ZoneInfo

from app.config import Settings
from app.schedule_rules import (
    is_within_send_window,
    next_send_time,
    should_send_reminder,
)

BOGOTA = ZoneInfo("America/Bogota")
SETTINGS = Settings(backend_url="https://api.example.com", service_key="test-key")


def bogota(hour, minute=0, day=15):
    return datetime(2026, 1, day, hour, minute, tzinfo=BOGOTA)


def test_is_within_send_window_true_at_noon():
    assert is_within_send_window(bogota(12), SETTINGS) is True


def test_is_within_send_window_true_at_start():
    assert is_within_send_window(bogota(8), SETTINGS) is True


def test_is_within_send_window_false_before_start():
    assert is_within_send_window(bogota(6), SETTINGS) is False


def test_is_within_send_window_false_at_night():
    assert is_within_send_window(bogota(23), SETTINGS) is False


def test_is_within_send_window_false_at_end():
    assert is_within_send_window(bogota(20), SETTINGS) is False


def test_is_within_send_window_converts_utc_to_bogota():
    utc_noon = datetime(2026, 1, 15, 17, 0, tzinfo=timezone.utc)
    assert is_within_send_window(utc_noon, SETTINGS) is True


def test_is_within_send_window_treats_naive_as_utc():
    naive = datetime(2026, 1, 15, 17, 0)
    assert is_within_send_window(naive, SETTINGS) is True


def test_next_send_time_within_window_returns_same_moment():
    local = bogota(12, 30)
    assert next_send_time(local, SETTINGS) == local


def test_next_send_time_before_start_returns_same_day_at_8():
    assert next_send_time(bogota(6), SETTINGS) == bogota(8)


def test_next_send_time_after_end_returns_next_day_at_8():
    assert next_send_time(bogota(23), SETTINGS) == bogota(8, day=16)


def test_next_send_time_at_end_returns_next_day_at_8():
    assert next_send_time(bogota(20), SETTINGS) == bogota(8, day=16)


def test_reminder_1_not_sent_before_2_hours():
    assert should_send_reminder(1.9, 1, bogota(12), SETTINGS) is False


def test_reminder_1_sent_at_2_hours():
    assert should_send_reminder(2.0, 1, bogota(12), SETTINGS) is True


def test_reminder_1_not_sent_outside_window():
    assert should_send_reminder(2.0, 1, bogota(23), SETTINGS) is False


def test_reminder_2_threshold():
    assert should_send_reminder(71.9, 2, bogota(12), SETTINGS) is False
    assert should_send_reminder(72.0, 2, bogota(12), SETTINGS) is True


def test_reminder_3_threshold():
    assert should_send_reminder(119.9, 3, bogota(12), SETTINGS) is False
    assert should_send_reminder(120.0, 3, bogota(12), SETTINGS) is True


def test_invalid_reminder_number_is_not_sent():
    assert should_send_reminder(200.0, 4, bogota(12), SETTINGS) is False
