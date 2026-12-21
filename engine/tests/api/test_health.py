"""Tests for the health route."""

from http import HTTPStatus

from httpx import ASGITransport, AsyncClient

from casefile.api.app import create_app
from casefile.store.database.connection import is_database_reachable


async def get_health_with_database(*, is_up: bool) -> dict[str, str]:
    app = create_app()
    app.dependency_overrides[is_database_reachable] = lambda: is_up
    transport = ASGITransport(app=app)

    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/api/v1/health")

    assert response.status_code == HTTPStatus.OK
    return response.json()


async def test_get_health_reports_ok_when_database_is_reachable() -> None:
    body = await get_health_with_database(is_up=True)

    assert body == {"status": "ok", "database": "ok"}


async def test_get_health_reports_degraded_when_database_is_unreachable() -> None:
    body = await get_health_with_database(is_up=False)

    assert body == {"status": "degraded", "database": "unreachable"}
