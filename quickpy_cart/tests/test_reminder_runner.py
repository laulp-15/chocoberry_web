from datetime import datetime, timedelta, timezone
from unittest.mock import Mock

from app.backend_client import EmailNotConfiguredError, ReminderNotDueError
from app.config import Settings
from app.reminder_runner import run_once

SETTINGS = Settings(
    backend_url="http://localhost:4000/api", service_key="test-service-key"
)
NOW = datetime(2026, 1, 15, 15, 0, tzinfo=timezone.utc)
THRESHOLDS = {
    "recordatorio1Horas": 2,
    "recordatorio2Horas": 72,
    "recordatorio3Horas": 120,
}


def created(hours_ago, reference=NOW):
    moment = reference - timedelta(hours=hours_ago)
    return moment.isoformat().replace("+00:00", "Z")


def make_client(carts, status=None):
    client = Mock()
    client.get_abandoned_carts.return_value = carts
    client.get_reminder_status.return_value = status if status is not None else {}
    client.mark_reminder_sent.return_value = {"estado": "enviado"}
    return client


def test_run_once_sends_reminder_1():
    cart = {"id_carrito": 10, "created_at": created(3)}
    client = make_client([cart], {"recordatorios": []})

    processed = run_once(settings=SETTINGS, client=client, now=NOW)

    assert processed == 1
    client.get_reminder_status.assert_called_once_with(10)
    client.mark_reminder_sent.assert_called_once_with(
        10, 1, cart["created_at"], THRESHOLDS
    )


def test_run_once_skips_cart_that_does_not_meet_age():
    cart = {"id_carrito": 11, "created_at": created(1)}
    client = make_client([cart])

    processed = run_once(settings=SETTINGS, client=client, now=NOW)

    assert processed == 0
    client.get_reminder_status.assert_not_called()
    client.mark_reminder_sent.assert_not_called()


def test_run_once_returns_zero_outside_bogota_window():
    night = datetime(2026, 1, 15, 2, 0, tzinfo=timezone.utc)
    cart = {"id_carrito": 12, "created_at": created(3, reference=night)}
    client = make_client([cart])

    processed = run_once(settings=SETTINGS, client=client, now=night)

    assert processed == 0
    client.get_abandoned_carts.assert_not_called()
    client.mark_reminder_sent.assert_not_called()


def test_run_once_skips_already_sent_reminder():
    cart = {"id_carrito": 13, "created_at": created(3)}
    status = {
        "recordatorios": [
            {"numero_recordatorio": 1, "estado": "enviado"}
        ]
    }
    client = make_client([cart], status)

    processed = run_once(settings=SETTINGS, client=client, now=NOW)

    assert processed == 0
    client.get_reminder_status.assert_called_once_with(13)
    client.mark_reminder_sent.assert_not_called()


def test_run_once_rn11_sends_only_the_highest_reminder():
    cart = {"id_carrito": 14, "created_at": created(130)}
    client = make_client([cart], {"recordatorios": []})

    processed = run_once(settings=SETTINGS, client=client, now=NOW)

    assert processed == 1
    client.mark_reminder_sent.assert_called_once_with(
        14, 3, cart["created_at"], THRESHOLDS
    )


def test_run_once_respects_daily_email_limit():
    settings = Settings(
        backend_url="http://localhost:4000/api",
        service_key="test-service-key",
        daily_email_limit=1,
    )
    carts = [
        {"id_carrito": 15, "created_at": created(3)},
        {"id_carrito": 16, "created_at": created(4)},
    ]
    client = make_client(carts, {"recordatorios": []})

    processed = run_once(settings=settings, client=client, now=NOW)

    assert processed == 1
    client.mark_reminder_sent.assert_called_once()
    client.get_reminder_status.assert_called_once_with(15)


def test_run_once_skips_cart_on_umbral_no_alcanzado():
    cart = {"id_carrito": 17, "created_at": created(3)}
    client = make_client([cart], {"recordatorios": []})
    client.mark_reminder_sent.side_effect = ReminderNotDueError(
        "umbral no alcanzado", status_code=409, code="UMBRAL_NO_ALCANZADO"
    )

    processed = run_once(settings=SETTINGS, client=client, now=NOW)

    assert processed == 0
    client.mark_reminder_sent.assert_called_once()


def test_run_once_stops_sending_on_email_not_configured():
    carts = [
        {"id_carrito": 18, "created_at": created(3)},
        {"id_carrito": 19, "created_at": created(4)},
    ]
    client = make_client(carts, {"recordatorios": []})
    client.mark_reminder_sent.side_effect = EmailNotConfiguredError(
        "correo no configurado",
        status_code=503,
        code="QUICKPY_EMAIL_NOT_CONFIGURED",
    )

    processed = run_once(settings=SETTINGS, client=client, now=NOW)

    assert processed == 0
    client.get_reminder_status.assert_called_once_with(18)
    client.mark_reminder_sent.assert_called_once()


def test_run_once_reads_carts_from_data_wrapper():
    cart = {"id_carrito": 20, "created_at": created(3)}
    client = make_client({"data": [cart]}, {"recordatorios": []})

    processed = run_once(settings=SETTINGS, client=client, now=NOW)

    assert processed == 1
