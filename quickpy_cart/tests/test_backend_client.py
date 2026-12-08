from unittest.mock import Mock

import pytest
import requests

from app.backend_client import (
    BackendClient,
    BackendClientError,
    EmailNotConfiguredError,
    ReminderNotDueError,
)
from app.config import Settings

SETTINGS = Settings(
    backend_url="http://localhost:4000/api", service_key="test-service-key"
)
THRESHOLDS = {
    "recordatorio1Horas": 2,
    "recordatorio2Horas": 72,
    "recordatorio3Horas": 120,
}
FECHA = "2026-01-15T12:00:00Z"


def make_response(status_code, payload=None, bad_json=False):
    response = Mock()
    response.status_code = status_code
    if bad_json:
        response.json.side_effect = ValueError("invalid json")
    else:
        response.json.return_value = payload if payload is not None else {}
    return response


def make_client(session, sleep):
    return BackendClient(SETTINGS, session=session, sleep=sleep)


def test_get_eligible_carts_sends_key_header_thresholds_and_timeout():
    session = Mock()
    sleep = Mock()
    session.request.return_value = make_response(200, [])
    client = make_client(session, sleep)

    assert client.get_eligible_carts() == []

    args, kwargs = session.request.call_args
    assert args == (
        "GET",
        "http://localhost:4000/api/quickpy/carritos-elegibles",
    )
    assert kwargs["headers"] == {
        "x-quickpy-key": "test-service-key",
        "Accept": "application/json",
    }
    assert kwargs["params"] == THRESHOLDS
    assert kwargs["timeout"] == 10
    sleep.assert_not_called()


def test_url_works_when_backend_url_has_no_api_suffix():
    session = Mock()
    session.request.return_value = make_response(200, [])
    settings = Settings(
        backend_url="http://localhost:4000", service_key="test-service-key"
    )
    client = BackendClient(settings, session=session, sleep=Mock())

    client.get_eligible_carts()

    args, _ = session.request.call_args
    assert args[1] == "http://localhost:4000/api/quickpy/carritos-elegibles"


def test_retries_on_500_then_succeeds():
    session = Mock()
    sleep = Mock()
    session.request.side_effect = [make_response(500), make_response(200, [])]
    client = make_client(session, sleep)

    assert client.get_eligible_carts() == []

    assert session.request.call_count == 2
    sleep.assert_called_once_with(5)


def test_retries_on_429_then_succeeds():
    session = Mock()
    sleep = Mock()
    session.request.side_effect = [make_response(429), make_response(200, [])]
    client = make_client(session, sleep)

    assert client.get_eligible_carts() == []

    assert session.request.call_count == 2
    sleep.assert_called_once_with(5)


def test_gives_up_after_three_retries_with_backoff():
    session = Mock()
    sleep = Mock()
    session.request.side_effect = [make_response(500) for _ in range(4)]
    client = make_client(session, sleep)

    with pytest.raises(BackendClientError) as excinfo:
        client.get_eligible_carts()

    assert excinfo.value.status_code == 500
    assert session.request.call_count == 4
    assert [call.args[0] for call in sleep.call_args_list] == [5, 15, 45]


@pytest.mark.parametrize("error", [requests.ConnectionError, requests.Timeout])
def test_retries_on_connection_errors(error):
    session = Mock()
    sleep = Mock()
    session.request.side_effect = [error("boom"), make_response(200, [])]
    client = make_client(session, sleep)

    assert client.get_eligible_carts() == []

    assert session.request.call_count == 2
    sleep.assert_called_once_with(5)


def test_does_not_retry_on_401():
    session = Mock()
    sleep = Mock()
    session.request.return_value = make_response(401)
    client = make_client(session, sleep)

    with pytest.raises(BackendClientError) as excinfo:
        client.get_eligible_carts()

    assert excinfo.value.status_code == 401
    assert session.request.call_count == 1
    sleep.assert_not_called()


def test_request_reminder_posts_full_body():
    session = Mock()
    sleep = Mock()
    session.request.return_value = make_response(200, {"estado": "enviado"})
    client = make_client(session, sleep)

    result = client.request_reminder(42, 2, FECHA, THRESHOLDS)

    assert result == {"estado": "enviado"}

    args, kwargs = session.request.call_args
    assert args == (
        "POST",
        "http://localhost:4000/api/quickpy/recordatorios",
    )
    assert kwargs["json"] == {
        "id_carrito": 42,
        "numero_recordatorio": 2,
        "fecha_modificacion_carrito": FECHA,
        "recordatorio1Horas": 2,
        "recordatorio2Horas": 72,
        "recordatorio3Horas": 120,
    }
    assert kwargs["headers"]["x-quickpy-key"] == "test-service-key"


def test_request_reminder_accepts_settings_thresholds():
    session = Mock()
    session.request.return_value = make_response(200, {"estado": "enviado"})
    client = make_client(session, Mock())

    client.request_reminder(42, 1, FECHA, SETTINGS)

    _, kwargs = session.request.call_args
    assert kwargs["json"] == {
        "id_carrito": 42,
        "numero_recordatorio": 1,
        "fecha_modificacion_carrito": FECHA,
        "recordatorio1Horas": 2,
        "recordatorio2Horas": 72,
        "recordatorio3Horas": 120,
    }


def test_request_reminder_409_umbral_no_alcanzado_does_not_retry():
    session = Mock()
    sleep = Mock()
    session.request.return_value = make_response(
        409, {"success": False, "code": "UMBRAL_NO_ALCANZADO"}
    )
    client = make_client(session, sleep)

    with pytest.raises(ReminderNotDueError) as excinfo:
        client.request_reminder(42, 2, FECHA, THRESHOLDS)

    assert excinfo.value.status_code == 409
    assert excinfo.value.code == "UMBRAL_NO_ALCANZADO"
    assert session.request.call_count == 1
    sleep.assert_not_called()


def test_request_reminder_503_email_not_configured_does_not_retry():
    session = Mock()
    sleep = Mock()
    session.request.return_value = make_response(
        503, {"success": False, "code": "QUICKPY_EMAIL_NOT_CONFIGURED"}
    )
    client = make_client(session, sleep)

    with pytest.raises(EmailNotConfiguredError) as excinfo:
        client.request_reminder(42, 2, FECHA, THRESHOLDS)

    assert excinfo.value.status_code == 503
    assert excinfo.value.code == "QUICKPY_EMAIL_NOT_CONFIGURED"
    assert session.request.call_count == 1
    sleep.assert_not_called()


def test_cleanup_carts_posts_dias_retencion_and_reads_count():
    session = Mock()
    sleep = Mock()
    session.request.return_value = make_response(
        200, {"success": True, "data": {"carritos_eliminados": 7}}
    )
    client = make_client(session, sleep)

    assert client.cleanup_carts() == 7

    args, kwargs = session.request.call_args
    assert args == (
        "POST",
        "http://localhost:4000/api/quickpy/carritos/limpiar",
    )
    assert kwargs["json"] == {"dias_retencion": 14}
    assert kwargs["headers"]["x-quickpy-key"] == "test-service-key"


def test_cleanup_carts_returns_zero_without_data():
    session = Mock()
    session.request.return_value = make_response(200, {"success": True, "data": None})
    client = make_client(session, Mock())

    assert client.cleanup_carts(30) == 0
