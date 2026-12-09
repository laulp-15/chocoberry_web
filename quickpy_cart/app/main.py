"""Entry point for the QuickPy Cart reminder service."""

import argparse
from datetime import datetime

from app.log_setup import setup_logging
from app.reminder_runner import run_once

SCHEDULE_INTERVAL_HOURS = 1


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Servicio de recordatorios de QuickPy Cart."
    )
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument(
        "--once",
        action="store_true",
        help="Ejecuta una sola pasada y termina (producción).",
    )
    group.add_argument(
        "--scheduled",
        action="store_true",
        help="Repite la pasada cada hora con APScheduler (solo desarrollo).",
    )
    return parser


def run_scheduled(interval_hours: int = SCHEDULE_INTERVAL_HOURS) -> None:
    from apscheduler.schedulers.blocking import BlockingScheduler

    scheduler = BlockingScheduler()
    scheduler.add_job(
        run_once,
        "interval",
        hours=interval_hours,
        next_run_time=datetime.now(),
    )
    try:
        scheduler.start()
    except (KeyboardInterrupt, SystemExit):
        scheduler.shutdown()


def main(argv=None) -> int:
    args = build_parser().parse_args(argv)
    logger = setup_logging()

    if args.once:
        processed = run_once()
        logger.info("Total de recordatorios procesados: %d", processed)
        return processed

    logger.warning(
        "Modo --scheduled habilitado: APScheduler es solo para desarrollo."
    )
    run_scheduled()
    return 0


if __name__ == "__main__":
    main()
