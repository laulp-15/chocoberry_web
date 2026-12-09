"""Single reminder pass for QuickPy Cart.

The runner only talks to the backend through BackendClient. It never touches
MySQL or sends emails directly.
"""

import time
from datetime import datetime, timezone

from app.backend_client import (
    BackendClient,
    BackendClientError,
    EmailNotConfiguredError,
    ReminderNotDueError,
)
from app.config import Settings, load_settings
from app.log_setup import setup_logging
from app.schedule_rules import is_within_send_window

CART_PAUSE_SECONDS = 0.5


def _resolve_now(now: datetime | None) -> datetime:
    if now is None:
        return datetime.now(timezone.utc)
    if now.tzinfo is None:
        return now.replace(tzinfo=timezone.utc)
    return now


def _iso_utc(value):
    if isinstance(value, datetime):
        moment = value
        if moment.tzinfo is None:
            moment = moment.replace(tzinfo=timezone.utc)
        return (
            moment.astimezone(timezone.utc)
            .replace(microsecond=0)
            .isoformat()
            .replace("+00:00", "Z")
        )
    return value


def _cart_id(cart: dict):
    for key in ("id_carrito", "id", "cart_id"):
        if cart.get(key) is not None:
            return cart[key]
    return None


def _reminder_number(cart: dict) -> int:
    try:
        number = int(cart.get("numero_recordatorio"))
    except (TypeError, ValueError):
        return 0
    return number if 1 <= number <= 3 else 0


def _modified_at(cart: dict):
    value = cart.get("fecha_modificacion_carrito")
    if value is None:
        return None
    return _iso_utc(value)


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


def _unwrap_data(payload):
    if isinstance(payload, dict):
        return payload.get("data", payload)
    return payload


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
    backend = client if client is not None else BackendClient(current)
    thresholds = _thresholds(current)
    limit = current.daily_email_limit
    sent = 0
    failed = 0
    omitted = 0

    if is_within_send_window(moment, current):
        try:
            carts = _extract_carts(backend.get_eligible_carts())
        except BackendClientError as exc:
            logger.warning(
                "No se pudieron obtener carritos elegibles (estado %s).",
                exc.status_code,
            )
            carts = []

        for index, cart in enumerate(carts):
            if sent >= limit:
                logger.info(
                    "Límite diario alcanzado (%d); se detiene la pasada.", limit
                )
                break

            if index > 0:
                time.sleep(CART_PAUSE_SECONDS)

            cart_id = _cart_id(cart)
            if cart_id is None:
                logger.warning("Carrito sin identificador; se omite.")
                omitted += 1
                continue

            reminder_number = _reminder_number(cart)
            if reminder_number == 0:
                logger.info("Carrito %s sin recordatorio aplicable; se omite.", cart_id)
                omitted += 1
                continue

            modified_at = _modified_at(cart)
            if modified_at is None:
                logger.warning(
                    "Carrito %s sin fecha de modificación; se omite.", cart_id
                )
                omitted += 1
                continue

            try:
                response = backend.request_reminder(
                    cart_id, reminder_number, modified_at, thresholds
                )
            except ReminderNotDueError:
                logger.info(
                    "Carrito %s ya no requiere recordatorio (409); se omite.",
                    cart_id,
                )
                omitted += 1
                continue
            except EmailNotConfiguredError:
                logger.warning(
                    "Correo no configurado en el backend (503); se detiene la pasada."
                )
                failed += 1
                break
            except BackendClientError as exc:
                logger.warning(
                    "Carrito %s falló con estado %s; se continúa.",
                    cart_id,
                    exc.status_code,
                )
                failed += 1
                continue

            data = _unwrap_data(response)
            if not isinstance(data, dict):
                logger.warning(
                    "Carrito %s devolvió una respuesta inesperada; se omite.",
                    cart_id,
                )
                failed += 1
                continue

            estado = data.get("estado")
            if estado == "enviado":
                sent += 1
                logger.info(
                    "Recordatorio %d enviado para carrito %s.",
                    reminder_number,
                    cart_id,
                )
            elif estado == "omitido":
                omitted += 1
                logger.info(
                    "Carrito %s no enviado (estado %s); se continúa.",
                    cart_id,
                    estado,
                )
            else:
                failed += 1
                logger.info(
                    "Carrito %s no enviado (estado %s); se continúa.",
                    cart_id,
                    estado,
                )

            if data.get("limite_alcanzado"):
                logger.info(
                    "El backend informó límite diario alcanzado; se detiene la pasada."
                )
                break
    else:
        logger.info(
            "Fuera de la ventana de envío de Bogotá; no se solicitan recordatorios."
        )

    deleted = 0
    try:
        deleted = backend.cleanup_carts(current.cart_retention_days)
    except BackendClientError as exc:
        logger.warning(
            "La limpieza de carritos falló con estado %s; se continúa.",
            exc.status_code,
        )

    logger.info(
        "Resumen de la pasada: %d enviado(s), %d fallido(s), %d omitido(s), "
        "%d carrito(s) eliminado(s).",
        sent,
        failed,
        omitted,
        deleted,
    )
    return sent
