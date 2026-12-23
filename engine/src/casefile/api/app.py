"""Creates the FastAPI app, registers every router and turns on tracing."""

import logging
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response
from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor
from opentelemetry.trace import TracerProvider
from starlette.middleware.base import RequestResponseEndpoint

from casefile.api import health
from casefile.api.errors import add_error_handlers
from casefile.api.routes.builder.approve_pipeline import route as approve_pipeline
from casefile.api.routes.builder.confirm_sources import route as confirm_sources
from casefile.api.routes.builder.fetch_pipeline import route as fetch_pipeline
from casefile.api.routes.builder.list_pipelines import route as list_pipelines
from casefile.api.routes.builder.setup_pipeline import route as setup_pipeline
from casefile.api.routes.builder.start_drafting import route as start_drafting
from casefile.api.routes.builder.start_research import route as start_research
from casefile.api.routes.builder.update_rules import route as update_rules
from casefile.api.routes.builder.update_sources import route as update_sources
from casefile.api.routes.checker.decide_case import route as decide_case
from casefile.api.routes.checker.fetch_case import route as fetch_case
from casefile.api.routes.checker.list_cases import route as list_cases
from casefile.api.routes.checker.list_findings import route as list_findings
from casefile.api.routes.checker.start_case import route as start_case
from casefile.api.routes.checker.start_checks import route as start_checks
from casefile.api.routes.checker.upload_document import route as upload_document
from casefile.store.database import connection
from casefile.store.database.connection import engine
from casefile.store.repository.case import stop_unfinished_cases
from casefile.store.repository.document import stop_unfinished_checks
from casefile.store.repository.pipeline import stop_unfinished_work
from casefile.tracing import (
    current_trace_id,
    default_exporter,
    setup_logging,
    setup_tracing,
    trace_database,
)

TRACE_ID_HEADER = "X-Trace-Id"


def create_app(tracer_provider: TracerProvider | None = None) -> FastAPI:
    """Build the engine's HTTP app. Spans go to the global tracer provider unless one is given."""
    app = FastAPI(
        title="Casefile engine",
        summary="Checks KYC documents and shows its evidence. A person makes every decision.",
        version="0.1.0",
        lifespan=prepare_database,
    )
    app.include_router(health.router)
    app.include_router(setup_pipeline.router)
    app.include_router(fetch_pipeline.router)
    app.include_router(list_pipelines.router)
    app.include_router(start_research.router)
    app.include_router(update_sources.router)
    app.include_router(confirm_sources.router)
    app.include_router(start_drafting.router)
    app.include_router(update_rules.router)
    app.include_router(approve_pipeline.router)
    app.include_router(start_case.router)
    app.include_router(fetch_case.router)
    app.include_router(upload_document.router)
    app.include_router(start_checks.router)
    app.include_router(list_cases.router)
    app.include_router(list_findings.router)
    app.include_router(decide_case.router)

    add_error_handlers(app)
    app.middleware("http")(add_trace_id_header)

    # Every request becomes a trace, with this app's spans inside it.
    FastAPIInstrumentor.instrument_app(app, tracer_provider=tracer_provider)
    return app


@asynccontextmanager
async def prepare_database(app: FastAPI) -> AsyncGenerator[None]:
    """On start, create the tables, and stop any work that the last stop of the engine cut short."""
    del app  # FastAPI passes it; the database doesn't need it.
    # The repository imports its tables, which registers them with create_tables().
    await connection.create_tables()
    await stop_unfinished_work()
    await stop_unfinished_checks()
    await stop_unfinished_cases()
    yield


async def add_trace_id_header(request: Request, call_next: RequestResponseEndpoint) -> Response:
    """Return the trace id on every response, so a caller can find the request in the traces."""
    response = await call_next(request)
    trace_id = current_trace_id()

    if trace_id is not None:
        response.headers[TRACE_ID_HEADER] = trace_id

    return response


setup_logging(logging.INFO)
setup_tracing(default_exporter())
trace_database(engine)
app = create_app()
