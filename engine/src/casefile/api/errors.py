"""Turns the engine's errors into HTTP responses, once, for every route."""

from http import HTTPStatus

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from casefile.errors import (
    AIError,
    ConflictError,
    InputError,
    NotFoundError,
    RequestRejectedError,
    SearchError,
)


def add_error_handlers(app: FastAPI) -> None:
    """Register a handler for each engine error."""
    app.add_exception_handler(RequestRejectedError, reject_request)
    app.add_exception_handler(InputError, reject_input)
    app.add_exception_handler(NotFoundError, report_not_found)
    app.add_exception_handler(ConflictError, report_conflict)
    app.add_exception_handler(AIError, report_ai_failure)
    app.add_exception_handler(SearchError, report_search_failure)


async def reject_request(request: Request, error: Exception) -> JSONResponse:
    """A rejected request is the caller's to fix: 422, with the reason."""
    del request  # FastAPI passes it; the response doesn't need it.
    assert isinstance(error, RequestRejectedError)
    return JSONResponse({"detail": error.reason}, status_code=HTTPStatus.UNPROCESSABLE_ENTITY)


async def reject_input(request: Request, error: Exception) -> JSONResponse:
    """Input that breaks a rule is the caller's to fix: 422, with which rule, in plain words."""
    del request  # FastAPI passes it; the response doesn't need it.
    assert isinstance(error, InputError)
    return JSONResponse({"detail": str(error)}, status_code=HTTPStatus.UNPROCESSABLE_ENTITY)


async def report_not_found(request: Request, error: Exception) -> JSONResponse:
    """No record has the id the caller gave: 404."""
    del request  # FastAPI passes it; the response doesn't need it.
    assert isinstance(error, NotFoundError)
    return JSONResponse({"detail": str(error)}, status_code=HTTPStatus.NOT_FOUND)


async def report_conflict(request: Request, error: Exception) -> JSONResponse:
    """The action doesn't fit where the record stands: 409, so the caller waits, then asks again."""
    del request  # FastAPI passes it; the response doesn't need it.
    assert isinstance(error, ConflictError)
    return JSONResponse({"detail": str(error)}, status_code=HTTPStatus.CONFLICT)


async def report_ai_failure(request: Request, error: Exception) -> JSONResponse:
    """The model failed after its retries: 502, so the caller knows the request itself was fine."""
    del request  # FastAPI passes it; the response doesn't need it.
    assert isinstance(error, AIError)
    return JSONResponse({"detail": str(error)}, status_code=HTTPStatus.BAD_GATEWAY)


async def report_search_failure(request: Request, error: Exception) -> JSONResponse:
    """The web search failed: 502, so the caller knows the request itself was fine."""
    del request  # FastAPI passes it; the response doesn't need it.
    assert isinstance(error, SearchError)
    return JSONResponse({"detail": str(error)}, status_code=HTTPStatus.BAD_GATEWAY)
