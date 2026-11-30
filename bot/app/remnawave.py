"""Клиент Remnawave Panel API для сервисных запросов бота."""

from __future__ import annotations

import httpx


class RemnawaveError(RuntimeError):
    pass


class RemnawaveClient:
    """Минимальная обёртка над API панели: пользователи и агрегированная статистика.

    TODO(backend):
      * суточная история трафика агрегируется из статистики нод Xray
        (Remnawave не отдаёт per-user график готовыми точками);
      * разделение «мобильный / базовый» вычисляется по config profiles
        (user instances) пользователя.
    """

    def __init__(self, base_url: str | None, token: str | None, timeout: float = 10.0) -> None:
        self._base = (base_url or "").rstrip("/")
        self._token = token or ""
        self._timeout = timeout

    @property
    def enabled(self) -> bool:
        return bool(self._base and self._token)

    def _headers(self) -> dict[str, str]:
        return {
            "Authorization": f"Bearer {self._token}",
            "Accept": "application/json",
        }

    async def get_user_by_username(self, username: str) -> dict:
        if not self.enabled:
            raise RemnawaveError("Remnawave API не настроен (REMNAWAVE_API_URL / REMNAWAVE_API_TOKEN)")
        async with httpx.AsyncClient(timeout=self._timeout) as client:
            response = await client.get(
                f"{self._base}/api/users/by-username/{username}",
                headers=self._headers(),
            )
            response.raise_for_status()
            payload = response.json()
        data = payload.get("response", payload)
        if not isinstance(data, dict):
            raise RemnawaveError("Неожиданный ответ Remnawave API")
        return data
