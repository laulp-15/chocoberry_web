"""Logging setup for QuickPy Cart.

Logs must never contain customer emails, names, addresses or the service
key. A redaction filter provides a safety net on top of disciplined log
statements.
"""

import logging
import os
import re

LOGGER_NAME = "quickpy_cart"
LOG_FORMAT = "%(asctime)s | %(levelname)s | %(message)s"

_EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
_REDACTED = "[redactado]"


class _RedactFilter(logging.Filter):
    """Remove sensitive values from log messages before they are emitted."""

    def __init__(self) -> None:
        super().__init__()
        self._service_key = os.environ.get("QUICKPY_SERVICE_KEY", "").strip()

    def filter(self, record: logging.LogRecord) -> bool:
        message = record.getMessage()
        message = _EMAIL_RE.sub(_REDACTED, message)
        if self._service_key:
            message = message.replace(self._service_key, _REDACTED)
        record.msg = message
        record.args = None
        return True


def setup_logging(level: int = logging.INFO) -> logging.Logger:
    """Return the configured "quickpy_cart" logger."""
    logger = logging.getLogger(LOGGER_NAME)
    logger.setLevel(level)
    logger.propagate = False

    if not any(getattr(h, "_quickpy_handler", False) for h in logger.handlers):
        handler = logging.StreamHandler()
        handler.setFormatter(logging.Formatter(LOG_FORMAT))
        handler.addFilter(_RedactFilter())
        handler._quickpy_handler = True
        logger.addHandler(handler)

    return logger
