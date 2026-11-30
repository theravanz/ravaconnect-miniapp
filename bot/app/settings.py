"""Конфигурация сервиса бота через переменные окружения."""

from __future__ import annotations

import os
from dataclasses import dataclass


@dataclass(frozen=True, slots=True)
class Settings:
    bot_token: str
    webapp_url: str
    webhook_secret: str
    remnawave_api_url: str | None
    remnawave_api_token: str | None
    api_host: str
    api_port: int


def load_settings() -> Settings:
    token = os.getenv("BOT_TOKEN", "")
    if not token:
        raise RuntimeError(
            "BOT_TOKEN не задан. Укажите токен бота из @BotFather в переменных окружения."
        )
    return Settings(
        bot_token=token,
        webapp_url=os.getenv("WEBAPP_URL", "https://localhost:3000"),
        webhook_secret=os.getenv("WEBHOOK_SECRET", ""),
        remnawave_api_url=(os.getenv("REMNAWAVE_API_URL") or "").rstrip("/") or None,
        remnawave_api_token=os.getenv("REMNAWAVE_API_TOKEN") or None,
        api_host=os.getenv("API_HOST", "0.0.0.0"),
        api_port=int(os.getenv("API_PORT", "8080")),
    )
