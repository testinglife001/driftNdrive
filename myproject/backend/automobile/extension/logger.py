from __future__ import annotations

import logging
from logging.handlers import RotatingFileHandler
from pathlib import Path

from .helpers import ensure_dir

try:
    from loguru import logger as _logger
except Exception:  # pragma: no cover
    _logger = None


def _std_logger(name: str, log_dir: str | Path):
    logger = logging.getLogger(name)
    if logger.handlers:
        return logger

    logger.setLevel(logging.INFO)
    ensure_dir(Path(log_dir))
    formatter = logging.Formatter("%(asctime)s %(levelname)s %(name)s %(message)s")

    file_handler = RotatingFileHandler(Path(log_dir) / "automation.log", maxBytes=5_000_000, backupCount=5, encoding="utf-8")
    file_handler.setFormatter(formatter)
    stream_handler = logging.StreamHandler()
    stream_handler.setFormatter(formatter)

    logger.addHandler(file_handler)
    logger.addHandler(stream_handler)
    logger.propagate = False
    return logger


def get_logger(name: str = "automobile.extension", log_dir: str | Path = "logs"):
    if _logger is None:
        return _std_logger(name, log_dir)

    return _logger.bind(name=name)

