from datetime import datetime, timezone
from unittest.mock import Mock

import pytest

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
FECHA = "2026-01-15T12:00:00Z"


@pytest.fixture(autouse=True)
def _no_cart_pause(monkeypatch):
    monkeypatch.setattr("app.reminder_runner.time.sleep", lambda _seconds: None)


def make_client(carts, response=None, deleted=0):
    client = Mock()
    client.get_eligible_carts.return_value = carts
    client.request_reminder.return_value = (
        response if response is not None else {"data": {"estado": "enviado"}}
    )
    client.cleanup_carts.return_value = deleted
    return client


def test_run_once_sends_due_reminder_and_cleans_up():
    cart = {
        "id_carrito": 10,
        "numero_recordatorio": 1,
        "fecha_modificacion_carrito": FECHA,
    }
    client = make_client([cart], deleted=3)

    processed = run_once(settings=SETTINGS, client=client, now=NOW)

    assert processed == 1
    client.get_eligible_carts.assert_called_once_with()
    client.request_reminder.assert_called_once_with(10, 1, FECHA, THRESHOLDS)
    client.cleanup_carts.assert_called_once_with(14)


def test_run_once_counts_only_sent_reminders():
    cart = {
        "id_carrito": 11,
        "numero_recordatorio": 1,
        "fecha_modificacion_carrito": FECHA,
    }
    client = make_client(
        [cart],
        response={
            "data": {"estado": "omitido", "motivo": "recordatorio ya enviado"}
        },
    )

    processed = run_once(settings=SETTINGS, client=client, now=NOW)

    assert processed == 0
    client.request_reminder.assert_called_once_with(11, 1, FECHA, THRESHOLDS)
    client.cleanup_carts.assert_called_once_with(14)


def test_run_once_outside_window_skips_sending_but_cleans_up():
    night = datetime(2026, 1, 15, 2, 0, tzinfo=timezone.utc)
    cart = {
        "id_carrito": 12,
        "numero_recordatorio": 1,
        "fecha_modificacion_carrito": FECHA,
    }
    client = make_client([cart], deleted=2)

    processed = run_once(settings=SETTINGS, client=client, now=night)

    assert processed == 0
    client.get_eligible_carts.assert_not_called()
    client.request_reminder.assert_not_called()
    client.cleanup_carts.assert_called_once_with(14)


def test_run_once_rn11_uses_backend_highest_reminder():
    cart = {
        "id_carrito": 13,
        "numero_recordatorio": 3,
        "fecha_modificacion_carrito": FECHA,
    }
    client = make_client([cart])

    processed = run_once(settings=SETTINGS, client=client, now=NOW)

    assert processed == 1
    client.request_reminder.assert_called_once_with(13, 3, FECHA, THRESHOLDS)


def test_run_once_respects_daily_email_limit():
    settings = Settings(
        backend_url="http://localhost:4000/api",
        service_key="test-service-key",
        daily_email_limit=1,
    )
    carts = [
        {
            "id_carrito": 14,
            "numero_recordatorio": 1,
            "fecha_modificacion_carrito": FECHA,
        },
        {
            "id_carrito": 15,
            "numero_recordatorio": 1,
            "fecha_modificacion_carrito": FECHA,
        },
    ]
    client = make_client(carts)

    processed = run_once(settings=settings, client=client, now=NOW)

    assert processed == 1
    client.request_reminder.assert_called_once_with(14, 1, FECHA, THRESHOLDS)
    client.cleanup_carts.assert_called_once_with(14)


def test_run_once_stops_when_backend_reports_daily_limit():
    carts = [
        {
            "id_carrito": 16,
            "numero_recordatorio": 1,
            "fecha_modificacion_carrito": FECHA,
        },
        {
            "id_carrito": 17,
            "numero_recordatorio": 1,
            "fecha_modificacion_carrito": FECHA,
        },
    ]
    client = make_client(
        carts,
        response={
            "data": {
                "estado": "omitido",
                "motivo": "límite diario alcanzado",
                "limite_alcanzado": True,
            }
        },
    )

    processed = run_once(settings=SETTINGS, client=client, now=NOW)

    assert processed == 0
    client.request_reminder.assert_called_once()
    client.cleanup_carts.assert_called_once_with(14)


def test_run_once_skips_cart_on_umbral_no_alcanzado():
    cart = {
        "id_carrito": 18,
        "numero_recordatorio": 2,
        "fecha_modificacion_carrito": FECHA,
    }
    client = make_client([cart])
    client.request_reminder.side_effect = ReminderNotDueError(
        "umbral no alcanzado", status_code=409, code="UMBRAL_NO_ALCANZADO"
    )

    processed = run_once(settings=SETTINGS, client=client, now=NOW)

    assert processed == 0
    client.request_reminder.assert_called_once()
    client.cleanup_carts.assert_called_once_with(14)


def test_run_once_stops_sending_on_email_not_configured():
    carts = [
        {
            "id_carrito": 19,
            "numero_recordatorio": 1,
            "fecha_modificacion_carrito": FECHA,
        },
        {
            "id_carrito": 20,
            "numero_recordatorio": 1,
            "fecha_modificacion_carrito": FECHA,
        },
    ]
    client = make_client(carts)
    client.request_reminder.side_effect = EmailNotConfiguredError(
        "correo no configurado",
        status_code=503,
        code="QUICKPY_EMAIL_NOT_CONFIGURED",
    )

    processed = run_once(settings=SETTINGS, client=client, now=NOW)

    assert processed == 0
    client.request_reminder.assert_called_once()
    client.cleanup_carts.assert_called_once_with(14)


def test_run_once_reads_carts_from_data_wrapper():
    cart = {
        "id_carrito": 21,
        "numero_recordatorio": 1,
        "fecha_modificacion_carrito": FECHA,
    }
    client = make_client({"data": [cart]})

    processed = run_once(settings=SETTINGS, client=client, now=NOW)

    assert processed == 1
    client.request_reminder.assert_called_once_with(21, 1, FECHA, THRESHOLDS)


def test_run_once_pauses_between_carts(monkeypatch):
    delays = []
    monkeypatch.setattr("app.reminder_runner.time.sleep", delays.append)
    carts = [
        {
            "id_carrito": 22,
            "numero_recordatorio": 1,
            "fecha_modificacion_carrito": FECHA,
        },
        {
            "id_carrito": 23,
            "numero_recordatorio": 1,
            "fecha_modificacion_carrito": FECHA,
        },
    ]
    client = make_client(carts)

    processed = run_once(settings=SETTINGS, client=client, now=NOW)

    assert processed == 2
    assert delays == [0.5]


def test_run_once_logs_full_summary(monkeypatch):
    logger = Mock()
    monkeypatch.setattr("app.reminder_runner.setup_logging", lambda: logger)
    carts = [
        {
            "id_carrito": 24,
            "numero_recordatorio": 1,
            "fecha_modificacion_carrito": FECHA,
        },
        {
            "id_carrito": 25,
            "numero_recordatorio": 1,
            "fecha_modificacion_carrito": FECHA,
        },
        {
            "id_carrito": 26,
            "numero_recordatorio": 1,
            "fecha_modificacion_carrito": FECHA,
        },
    ]
    client = make_client(carts, deleted=4)
    client.request_reminder.side_effect = [
        {"data": {"estado": "enviado"}},
        {"data": {"estado": "fallido"}},
        {"data": {"estado": "omitido"}},
    ]

    processed = run_once(settings=SETTINGS, client=client, now=NOW)

    assert processed == 1
    summary = logger.info.call_args_list[-1]
    assert summary.args == (
        "Resumen de la pasada: %d enviado(s), %d fallido(s), %d omitido(s), "
        "%d carrito(s) eliminado(s).",
        1,
        1,
        1,
        4,
    )
