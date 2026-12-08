"""Single reminder pass for QuickPy Cart.

The runner only talks to the backend through BackendClient. It never touches
MySQL or sends emails directly.
"""

import re
from datetime import datetime, timezone

from app.backend_client import (
    BackendClient,
    BackendClientError,
    EmailNotConfiguredError,
    ReminderNotDueError,
)
from app.config import Settings, load_settings
from app.log_setup import setup_logging
from app.schedule_rules import is_within_send_window, should_send_reminder

_DIGIT_KEY_RE = re.compile(
    r"^(?:recordatorio|reminder)[_-]?([123])(?:[_-]?(?:enviado|sent))?$",
    re.IGNORECASE,
)
_SENT_STATES = {"enviado", "sent", "ok", "true"}
_LIST_KEYS = {
    "recordatorios_enviados",
    "reminders_sent",
    "sent",
    "enviados",
    "recordatorios",
    "reminders",
}


def _resolve_now(now: datetime | None) -> datetime:
    if now is None:
        return datetime.now(timezone.utc)
    if now.tzinfo is None:
        return now.replace(tzinfo=timezone.utc)
    return now


def _parse_datetime(value) -> datetime:
    if isinstance(value, datetime):
        parsed = value
    elif isinstance(value, str):
        raw = value.strip()
        if not raw:
            raise ValueError("fecha vacía")
        if raw.endswith("Z"):
            raw = f"{raw[:-1]}+00:00"
        raw = raw.replace(" ", "T", 1)
        parsed = datetime.fromisoformat(raw)
    else:
        raise ValueError("fecha inválida")

    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed


def _iso_utc(value) -> str:
    if isinstance(value, datetime):
        moment = _parse_datetime(value).astimezone(timezone.utc)
        return moment.replace(microsecond=0).isoformat().replace("+00:00", "Z")
    return value


def _cart_id(cart: dict):
    for key in ("id_carrito", "id", "cart_id"):
        if cart.get(key) is not None:
            return cart[key]
    return None


def _cart_created_at(cart: dict):
    for key in ("created_at", "fecha_creacion"):
        if cart.get(key) is not None:
            return cart[key]
    raise ValueError("carrito sin created_at")


def _cart_modified_at(cart: dict):
    for key in ("fecha_modificacion_carrito", "created_at", "fecha_creacion"):
        if cart.get(key) is not None:
            return cart[key]
    return None


def _cart_age_hours(cart: dict, now: datetime) -> float:
    created = _parse_datetime(_cart_created_at(cart)).astimezone(timezone.utc)
    reference = now.astimezone(timezone.utc)
    return (reference - created).total_seconds() / 3600


def _extract_carts(payload):
    if isinstance(payload, list):
        return payload
    if isinstance(payload, dict):
        data = payload.get("data", payload)
        if isinstance(data, list):
            return data
        if isinstance(data, dict):
            for key in ("carritos", "carts", "items"):
                if isinstance(data.get(key), list):
                    return data[key]
    return []


def _is_sent_state(value) -> bool:
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        return value.strip().lower() in _SENT_STATES
    return False


def _collect_sent(value, sent: set[int]) -> None:
    if isinstance(value, bool):
        return
    if isinstance(value, int):
        if 1 <= value <= 3:
            sent.add(value)
        return
    if isinstance(value, str):
        if value.isdigit() and 1 <= int(value) <= 3:
            sent.add(int(value))
        return
    if isinstance(value, list):
        for item in value:
            _collect_sent(item, sent)
        return
    if isinstance(value, dict):
        state = value.get("estado", value.get("status"))
        if state is not None and _is_sent_state(state):
            number = value.get(
                "numero_recordatorio",
                value.get("numero", value.get("reminder_number")),
            )
            if number is not None:
                _collect_sent(number, sent)

        for key, item in value.items():
            match = _DIGIT_KEY_RE.match(str(key))
            if match:
                if _is_sent_state(item):
                    sent.add(int(match.group(1)))
                continue
            if str(key) == "data" or str(key) in _LIST_KEYS:
                _collect_sent(item, sent)


def _sent_reminders(status) -> set[int]:
    payload = status
    if isinstance(status, dict) and "data" in status:
        payload = status["data"]
    sent: set[int] = set()
    _collect_sent(payload, sent)
    return sent


def _due_reminder_number(
    age_hours: float, now: datetime, settings: Settings
) -> int:
    for number in (3, 2, 1):
        if should_send_reminder(age_hours, number, now, settings):
            return number
    return 0


def _thresholds(settings: Settings) -> dict[str, int]:
    return {
        "recordatorio1Horas": settings.reminder_1_hours,
        "recordatorio2Horas": settings.reminder_2_hours,
        "recordatorio3Horas": settings.reminder_3_hours,
    }


def run_once(settings=None, client=None, now=None) -> int:
    current = settings if settings is not None else load_settings()
    logger = setup_logging()
    moment = _resolve_now(now)

    if not is_within_send_window(moment, current):
        logger.info(
            "Fuera de la ventana de envío de Bogotá; no se procesan recordatorios."
        )
        return 0

    backend = client if client is not None else BackendClient(current)
    thresholds = _thresholds(current)
    limit = current.daily_email_limit
    processed = 0

    for cart in _extract_carts(backend.get_abandoned_carts()):
        if processed >= limit:
            logger.info("Límite diario alcanzado (%d); se detiene la pasada.", limit)
            break

        cart_id = _cart_id(cart)
        if cart_id is None:
            logger.warning("Carrito sin identificador; se omite.")
            continue

        try:
            age_hours = _cart_age_hours(cart, moment)
        except (TypeError, ValueError):
            logger.warning("Carrito %s con fecha inválida; se omite.", cart_id)
            continue

        reminder_number = _due_reminder_number(age_hours, moment, current)
        if reminder_number == 0:
            continue

        try:
            status = backend.get_reminder_status(cart_id)
            if reminder_number in _sent_reminders(status):
                logger.info(
                    "Carrito %s ya tiene el recordatorio %d enviado; se omite.",
                    cart_id,
                    reminder_number,
                )
                continue

            backend.mark_reminder_sent(
                cart_id,
                reminder_number,
                _iso_utc(_cart_modified_at(cart)),
                thresholds,
            )
        except ReminderNotDueError:
            logger.info(
                "Carrito %s ya no requiere recordatorio (409); se omite.",
                cart_id,
            )
            continue
        except EmailNotConfiguredError:
            logger.warning(
                "Correo no configurado en el backend (503); se detiene la pasada."
            )
            break
        except BackendClientError as exc:
            logger.warning(
                "Carrito %s falló con estado %s; se continúa.",
                cart_id,
                exc.status_code,
            )
            continue

        processed += 1
        logger.info(
            "Recordatorio %d procesado para carrito %s.",
            reminder_number,
            cart_id,
        )

    logger.info(
        "Resumen de la pasada: %d recordatorio(s) procesado(s).", processed
    )
    return processed
