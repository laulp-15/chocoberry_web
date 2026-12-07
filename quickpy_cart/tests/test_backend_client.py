from unittest.mock import Mock

import pytest
import requests

from app.backend_client import BackendClient, BackendClientError
from app.config import Settings

SETTINGS = Settings(
    backend_url="http://localhost:4000/api", service_key="test-service-key"
)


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


def test_get_abandoned_carts_sends_auth_header_and_timeout():
    session = Mock()
    sleep = Mock()
    session.request.return_value = make_response(200, [])
    client = make_client(session, sleep)

    assert client.get_abandoned_carts() == []

    args, kwargs = session.request.call_args
    assert args == ("GET", "http://localhost:4000/api/quickpy/carts/abandoned")
    assert kwargs["headers"]["Authorization"] == "Bearer test-service-key"
    assert kwargs["timeout"] == 10
    sleep.assert_not_called()


def test_url_works_when_backend_url_has_no_api_suffix():
    session = Mock()
    session.request.return_value = make_response(200, [])
    settings = Settings(
        backend_url="http://localhost:4000", service_key="test-service-key"
    )
    client = BackendClient(settings, session=session, sleep=Mock())

    client.get_abandoned_carts()

    args, _ = session.request.call_args
    assert args[1] == "http://localhost:4000/api/quickpy/carts/abandoned"


def test_retries_on_500_then_succeeds():
    session = Mock()
    sleep = Mock()
    session.request.side_effect = [make_response(500), make_response(200, [])]
    client = make_client(session, sleep)

    assert client.get_abandoned_carts() == []

    assert session.request.call_count == 2
    sleep.assert_called_once_with(1)


def test_retries_on_429_then_succeeds():
    session = Mock()
    sleep = Mock()
    session.request.side_effect = [make_response(429), make_response(200, [])]
    client = make_client(session, sleep)

    assert client.get_abandoned_carts() == []

    assert session.request.call_count == 2
    sleep.assert_called_once_with(1)


def test_gives_up_after_three_retries_with_backoff():
    session = Mock()
    sleep = Mock()
    session.request.side_effect = [make_response(500) for _ in range(4)]
    client = make_client(session, sleep)

    with pytest.raises(BackendClientError) as excinfo:
        client.get_abandoned_carts()

    assert excinfo.value.status_code == 500
    assert session.request.call_count == 4
    assert [call.args[0] for call in sleep.call_args_list] == [1, 2, 4]


@pytest.mark.parametrize("error", [requests.ConnectionError, requests.Timeout])
def test_retries_on_connection_errors(error):
    session = Mock()
    sleep = Mock()
    session.request.side_effect = [error("boom"), make_response(200, [])]
    client = make_client(session, sleep)

    assert client.get_abandoned_carts() == []

    assert session.request.call_count == 2
    sleep.assert_called_once_with(1)


def test_does_not_retry_on_401():
    session = Mock()
    sleep = Mock()
    session.request.return_value = make_response(401)
    client = make_client(session, sleep)

    with pytest.raises(BackendClientError) as excinfo:
        client.get_abandoned_carts()

    assert excinfo.value.status_code == 401
    assert session.request.call_count == 1
    sleep.assert_not_called()


def test_mark_reminder_sent_posts_numero_recordatorio():
    session = Mock()
    sleep = Mock()
    session.request.return_value = make_response(200, {"estado": "enviado"})
    client = make_client(session, sleep)

    assert client.mark_reminder_sent(42, 2) == {"estado": "enviado"}

    args, kwargs = session.request.call_args
    assert args == (
        "POST",
        "http://localhost:4000/api/quickpy/carts/42/reminder-sent",
    )
    assert kwargs["json"] == {"numero_recordatorio": 2}
    assert kwargs["headers"]["Authorization"] == "Bearer test-service-key"


def test_get_reminder_status_calls_correct_url():
    session = Mock()
    sleep = Mock()
    session.request.return_value = make_response(200, {"estado": "pendiente"})
    client = make_client(session, sleep)

    assert client.get_reminder_status(7) == {"estado": "pendiente"}

    args, _ = session.request.call_args
    assert args == (
        "GET",
        "http://localhost:4000/api/quickpy/carts/7/reminder-status",
    )
