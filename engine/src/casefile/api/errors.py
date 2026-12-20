"""Turns the engine's errors into HTTP responses, once, for every route."""

from http import HTTPStatus

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from casefile.errors import RequestRejectedError


def add_error_handlers(app: FastAPI) -> None:
    """Register a handler for each engine error."""
    app.add_exception_handler(RequestRejectedError, reject_request)


async def reject_request(request: Request, error: Exception) -> JSONResponse:
    """A rejected request is the caller's to fix: 422, with the reason."""
    del request  # FastAPI passes it; the response doesn't need it.
    assert isinstance(error, RequestRejectedError)
    return JSONResponse({"detail": error.reason}, status_code=HTTPStatus.UNPROCESSABLE_ENTITY)
