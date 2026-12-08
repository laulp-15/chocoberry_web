"""Entry point for the QuickPy Cart reminder service."""

from app.log_setup import setup_logging
from app.reminder_runner import run_once


def main() -> int:
    logger = setup_logging()
    processed = run_once()
    logger.info("Total de recordatorios procesados: %d", processed)
    return processed


if __name__ == "__main__":
    main()
