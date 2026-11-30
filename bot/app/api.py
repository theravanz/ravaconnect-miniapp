"""HTTP-API (aiohttp): проверка initData и проксирование данных Remnawave.

Эндпоинты:
  GET  /health                     — проверка живости
  POST /api/v1/session             — валидация Telegram initData -> данные подписки
  GET  /api/v1/traffic/history     — суточная история трафика (сборка на стороне бота)
"""

from __future__ import annotations

import json
import logging

from aiohttp import web
from aiogram import Bot
from aiogram.utils.web_app import safe_parse_webapp_init_data

from .remnawave import RemnawaveClient
from .settings import Settings

log = logging.getLogger("lime.api")


def _json(data: dict, status: int = 200) -> web.Response:
    return web.json_response(data, status=status)


async def handle_health(_: web.Request) -> web.Response:
    return _json({"ok": True, "service": "lime-bot"})


def _authorize(request: web.Request) -> tuple[str | None, web.Response | None]:
    """Извлекает initData из заголовка Authorization: tma <initData>."""
    header = request.headers.get("Authorization", "")
    if not header.startswith("tma "):
        return None, _json({"error": "Нужен заголовок Authorization: tma <initData>"}, 401)
    return header.removeprefix("tma ").strip(), None


async def handle_session(request: web.Request) -> web.Response:
    settings: Settings = request.app["settings"]
    remnawave: RemnawaveClient = request.app["remnawave"]

    raw, failure = _authorize(request)
    if failure:
        return failure

    try:
        parsed = safe_parse_webapp_init_data(token=settings.bot_token, init_data=raw or "")
    except ValueError:
        return _json({"error": "Подпись initData недействительна"}, 401)

    user = parsed.user
    username = (user.username if user and user.username else f"id{user.id if user else 0}") if user else ""

    bundle: dict = {
        "plan": "PRO",
        "expiresAt": None,
        "subscriptionUrl": None,
        "traffic": {"mobile": {"usedBytes": 0, "limitBytes": None}, "base": {"usedBytes": 0, "limitBytes": None}},
    }
    if remnawave.enabled and username:
        try:
            profile = await remnawave.get_user_by_username(username)
            bundle = {
                "plan": profile.get("tag") or "PRO",
                "expiresAt": profile.get("expireAt"),
                "subscriptionUrl": profile.get("subscriptionUrl"),
                "traffic": {
                    # TODO(backend): разбиение mobile/base по config profiles
                    "mobile": {"usedBytes": 0, "limitBytes": None},
                    "base": {
                        "usedBytes": profile.get("usedTrafficBytes", 0),
                        "limitBytes": profile.get("trafficLimitBytes"),
                    },
                },
            }
        except Exception as error:  # noqa: BLE001 — API должен оставаться доступным
            log.warning("Remnawave недоступен: %s", error)

    return _json({"telegramId": user.id if user else None, "bundle": bundle})


async def handle_traffic_history(request: web.Request) -> web.Response:
    """Суточная история трафика пользователя.

    TODO(backend): агрегация из статистики нод Xray / Remnawave bandwidth stats.
    Пока возвращается пустая история — интерфейс показывает «собирается».
    """
    _, failure = _authorize(request)
    if failure:
        return failure

    try:
        days = min(180, max(7, int(request.query.get("days", "119"))))
    except ValueError:
        days = 119

    return _json({"days": days, "points": []})


async def handle_webhook(request: web.Request) -> web.Response:
    settings: Settings = request.app["settings"]
    bot: Bot = request.app["bot"]
    dp = request.app["dp"]

    if settings.webhook_secret:
        secret = request.headers.get("X-Telegram-Bot-Api-Secret-Token", "")
        if secret != settings.webhook_secret:
            return _json({"error": "forbidden"}, 403)

    update = json.loads(await request.text())
    await dp.feed_webhook_update(bot, update)
    return web.Response(status=200)


def build_app(bot: Bot, dp, settings: Settings) -> web.Application:
    app = web.Application()
    app["bot"] = bot
    app["dp"] = dp
    app["settings"] = settings
    app["remnawave"] = RemnawaveClient(settings.remnawave_api_url, settings.remnawave_api_token)

    app.router.add_get("/health", handle_health)
    app.router.add_post("/webhook", handle_webhook)
    app.router.add_post("/api/v1/session", handle_session)
    app.router.add_get("/api/v1/traffic/history", handle_traffic_history)
    return app
