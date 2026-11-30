"""Точка входа: aiohttp-сервер с webhook Telegram и HTTP-API мини-приложения."""

from __future__ import annotations

import asyncio
import logging

from aiohttp import web
from aiogram import Bot, Dispatcher
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode
from aiogram.storage.memory import MemoryStorage

from .api import build_app
from .handlers import router
from .settings import load_settings

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
log = logging.getLogger("lime.main")


async def main() -> None:
    settings = load_settings()

    bot = Bot(
        token=settings.bot_token,
        default=DefaultBotProperties(parse_mode=ParseMode.HTML),
    )
    dp = Dispatcher(storage=MemoryStorage())
    dp.include_router(router)

    app = build_app(bot, dp, settings)
    runner = web.AppRunner(app)
    await runner.setup()
    site = web.TCPSite(runner, host=settings.api_host, port=settings.api_port)
    await site.start()
    log.info("API и webhook слушают http://%s:%s", settings.api_host, settings.api_port)

    try:
        await asyncio.Event().wait()  # держим процесс живым
    finally:
        await runner.cleanup()


if __name__ == "__main__":
    asyncio.run(main())
