"""The health route, which tells a caller whether the engine and its database are up."""

from typing import Annotated, Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from casefile.store.database.connection import is_database_reachable

router = APIRouter(prefix="/api/v1", tags=["health"])


class HealthResponse(BaseModel):
    """Whether the engine and its database are up."""

    status: Literal["ok", "degraded"]
    database: Literal["ok", "unreachable"]


@router.get("/health", summary="Check the engine and its database")
async def get_health(
    is_database_up: Annotated[bool, Depends(is_database_reachable)],
) -> HealthResponse:
    """Report whether the engine can reach its database."""
    if is_database_up:
        return HealthResponse(status="ok", database="ok")

    return HealthResponse(status="degraded", database="unreachable")
