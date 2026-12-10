from unittest.mock import Mock

import pytest

import app.main as main_module


def test_main_once_runs_single_pass_and_returns_processed(monkeypatch):
    logger = Mock()
    run_once = Mock(return_value=3)
    run_scheduled = Mock()
    monkeypatch.setattr(main_module, "setup_logging", lambda: logger)
    monkeypatch.setattr(main_module, "run_once", run_once)
    monkeypatch.setattr(main_module, "run_scheduled", run_scheduled)

    assert main_module.main(["--once"]) == 3
    run_once.assert_called_once_with()
    run_scheduled.assert_not_called()
    logger.info.assert_called_with("Total de recordatorios procesados: %d", 3)


def test_main_scheduled_uses_scheduler(monkeypatch):
    logger = Mock()
    run_scheduled = Mock()
    monkeypatch.setattr(main_module, "setup_logging", lambda: logger)
    monkeypatch.setattr(main_module, "run_scheduled", run_scheduled)

    assert main_module.main(["--scheduled"]) == 0
    run_scheduled.assert_called_once_with()
    logger.warning.assert_called_once()


@pytest.mark.parametrize("argv", [[], ["--once", "--scheduled"]])
def test_main_requires_exactly_one_mode(argv):
    with pytest.raises(SystemExit):
        main_module.main(argv)
