# vehicle_ads/utils/logging.py
import logging
from functools import wraps


def get_logger(name: str):
    return logging.getLogger(name)


def log_ai_call(provider: str, action: str):
    def decorator(func):
        @wraps(func)
        def wrapper(*args, **kwargs):
            logger = logging.getLogger("vehicle_ads")
            logger.info("AI call started | provider=%s | action=%s", provider, action)
            result = func(*args, **kwargs)
            logger.info("AI call finished | provider=%s | action=%s", provider, action)
            return result
        return wrapper
    return decorator


def log_fb_call(action: str):
    def decorator(func):
        @wraps(func)
        def wrapper(*args, **kwargs):
            logger = logging.getLogger("vehicle_ads")
            logger.info("Facebook call started | action=%s", action)
            result = func(*args, **kwargs)
            logger.info("Facebook call finished | action=%s", action)
            return result
        return wrapper
    return decorator
    