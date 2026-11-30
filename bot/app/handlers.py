"""Telegram-обработчики: /start с кнопкой запуска Mini App."""

from __future__ import annotations

from aiogram import Router
from aiogram.filters import CommandObject, CommandStart
from aiogram.types import Message, KeyboardButton, ReplyKeyboardMarkup, WebAppInfo

from .settings import Settings

router = Router(name="main")


@router.message(CommandStart())
async def handle_start(message: Message, command: CommandObject, settings: Settings) -> None:
    """Приветствие и кнопка запуска мини-приложения."""
    keyboard = ReplyKeyboardMarkup(
        keyboard=[[KeyboardButton(text="Открыть приложение", web_app=WebAppInfo(url=settings.webapp_url))]],
        resize_keyboard=True,
        is_persistent=True,
        input_field_placeholder="Команды появятся позже…",
    )
    await message.answer(
        "<b>Привет!</b> Это личный кабинет LIME VPN.\n\n"
        "Нажмите кнопку ниже, чтобы открыть приложение: срок подписки, "
        "трафик, ссылка подключения и активность в одном экране.",
        reply_markup=keyboard,
    )


@router.message()
async def handle_fallback(message: Message) -> None:
    """Заглушка: любые сообщения до появления полноценных сценариев."""
    await message.answer("Раздел в разработке. Откройте мини-приложение кнопкой выше.")
