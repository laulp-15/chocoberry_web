"""HTTP client for the QuickPy Cart backend.

Python never touches MySQL or email credentials; it only talks to the
Express backend using the service key.
"""

import time
from typing import Any

import requests

from app.config import Settings
from app.log_setup import setup_logging

MAX_RETRIES = 3
RETRY_BACKOFF_SECONDS = (1, 2, 4)
REQUEST_TIMEOUT_SECONDS = 10

ABANDONED_CARTS_PATH = "/api/quickpy/carts/abandoned"
REMINDER_SENT_PATH = "/api/quickpy/carts/{cart_id}/reminder-sent"
REMINDER_STATUS_PATH = "/api/quickpy/carts/{cart_id}/reminder-status"


class BackendClientError(Exception):
    """Raised when the backend rejects a request or keeps failing."""

    def __init__(
        self,
        message: str,
        status_code: int | None = None,
        code: str | None = None,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code


class ReminderNotDueError(BackendClientError):
    """The backend says the reminder threshold is no longer applicable."""


class EmailNotConfiguredError(BackendClientError):
    """The backend has no email adapter configured."""


def _error_code(response) -> str | None:
    try:
        body = response.json()
    except ValueError:
        return None
    if isinstance(body, dict):
        code = body.get("code")
        if isinstance(code, str):
            return code
    return None


def _threshold_payload(thresholds) -> dict[str, int]:
    if isinstance(thresholds, dict):
        def pick(camel: str, snake: str):
            if camel in thresholds:
                return thresholds[camel]
            return thresholds[snake]
    else:
        def pick(camel: str, snake: str):
            return getattr(thresholds, snake)

    return {
        "recordatorio1Horas": pick("recordatorio1Horas", "reminder_1_hours"),
        "recordatorio2Horas": pick("recordatorio2Horas", "reminder_2_hours"),
        "recordatorio3Horas": pick("recordatorio3Horas", "reminder_3_hours"),
    }


class BackendClient:
    def __init__(self, settings: Settings, session=None, sleep=time.sleep) -> None:
        self._settings = settings
        self._session = session if session is not None else requests.Session()
        self._sleep = sleep
        self._logger = setup_logging()

    def _url(self, path: str) -> str:
        base = self._settings.backend_url.rstrip("/")
        if base.endswith("/api"):
            base = base[: -len("/api")]
        return f"{base}/{path.lstrip('/')}"

    def _headers(self) -> dict[str, str]:
        return {
            "Authorization": f"Bearer {self._settings.service_key}",
            "Accept": "application/json",
        }

    def _wait_before_retry(
        self, attempt: int, method: str, path: str, reason: str
    ) -> None:
        delay = RETRY_BACKOFF_SECONDS[attempt]
        self._logger.warning(
            "Reintento %d/%d en %s %s (%s); espera %ds",
            attempt + 1,
            MAX_RETRIES,
            method,
            path,
            reason,
            delay,
        )
        self._sleep(delay)

    def _request(self, method: str, path: str, json: Any = None) -> Any:
        attempt = 0
        while True:
            try:
                response = self._session.request(
                    method,
                    self._url(path),
                    headers=self._headers(),
                    json=json,
                    timeout=REQUEST_TIMEOUT_SECONDS,
                )
            except (requests.ConnectionError, requests.Timeout) as exc:
                if attempt >= MAX_RETRIES:
                    raise BackendClientError(
                        f"{method} {path} falló tras {MAX_RETRIES} reintentos"
                    ) from exc
                self._wait_before_retry(
                    attempt, method, path, reason=type(exc).__name__
                )
                attempt += 1
                continue

            status = response.status_code

            if status in (409, 503):
                code = _error_code(response)
                if code == "UMBRAL_NO_ALCANZADO":
                    raise ReminderNotDueError(
                        f"{method} {path} responde {status} {code}",
                        status_code=status,
                        code=code,
                    )
                if code == "QUICKPY_EMAIL_NOT_CONFIGURED":
                    raise EmailNotConfiguredError(
                        f"{method} {path} responde {status} {code}",
                        status_code=status,
                        code=code,
                    )

            if status in (401, 403):
                raise BackendClientError(
                    f"{method} {path} no autorizado ({status})", status_code=status
                )

            if status == 429 or 500 <= status <= 599:
                if attempt >= MAX_RETRIES:
                    raise BackendClientError(
                        f"{method} {path} falló tras {MAX_RETRIES} reintentos "
                        f"({status})",
                        status_code=status,
                    )
                self._wait_before_retry(attempt, method, path, reason=str(status))
                attempt += 1
                continue

            if not 200 <= status < 300:
                raise BackendClientError(
                    f"{method} {path} respondió {status}", status_code=status
                )

            try:
                return response.json()
            except ValueError as exc:
                raise BackendClientError(
                    f"{method} {path} devolvió un JSON inválido", status_code=status
                ) from exc

    def get_abandoned_carts(self) -> Any:
        return self._request("GET", ABANDONED_CARTS_PATH)

    def mark_reminder_sent(
        self,
        cart_id: int | str,
        reminder_number: int,
        fecha_modificacion_carrito,
        thresholds,
    ) -> Any:
        path = REMINDER_SENT_PATH.format(cart_id=cart_id)
        payload = {
            "numero_recordatorio": reminder_number,
            "fecha_modificacion_carrito": fecha_modificacion_carrito,
            **_threshold_payload(thresholds),
        }
        return self._request("POST", path, json=payload)

    def get_reminder_status(self, cart_id: int | str) -> Any:
        return self._request("GET", REMINDER_STATUS_PATH.format(cart_id=cart_id))
