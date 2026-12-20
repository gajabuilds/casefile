"""Creates the FastAPI app, registers every router and turns on tracing."""

from fastapi import FastAPI, Request, Response
from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor
from opentelemetry.trace import TracerProvider
from starlette.middleware.base import RequestResponseEndpoint

from casefile.api import health
from casefile.api.errors import add_error_handlers
from casefile.api.routes.builder.fetch_pipeline import route as fetch_pipeline
from casefile.api.routes.builder.setup_pipeline import route as setup_pipeline
from casefile.store.database import engine
from casefile.tracing import current_trace_id, default_exporter, setup_tracing, trace_database

TRACE_ID_HEADER = "X-Trace-Id"


def create_app(tracer_provider: TracerProvider | None = None) -> FastAPI:
    """Build the engine's HTTP app. Spans go to the global tracer provider unless one is given."""
    app = FastAPI(
        title="Casefile engine",
        summary="Checks KYC documents and shows its evidence. A person makes every decision.",
        version="0.1.0",
    )
    app.include_router(health.router)
    app.include_router(setup_pipeline.router)
    app.include_router(fetch_pipeline.router)

    add_error_handlers(app)
    app.middleware("http")(add_trace_id_header)

    # Every request becomes a trace, with this app's spans inside it.
    FastAPIInstrumentor.instrument_app(app, tracer_provider=tracer_provider)
    return app


async def add_trace_id_header(request: Request, call_next: RequestResponseEndpoint) -> Response:
    """Return the trace id on every response, so a caller can find the request in the traces."""
    response = await call_next(request)
    trace_id = current_trace_id()

    if trace_id is not None:
        response.headers[TRACE_ID_HEADER] = trace_id

    return response


setup_tracing(default_exporter())
trace_database(engine)
app = create_app()
