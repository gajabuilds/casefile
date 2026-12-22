"""Logging and OpenTelemetry tracing for the whole engine: where logs and spans go."""

import structlog
from opentelemetry import trace
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.instrumentation.sqlalchemy import SQLAlchemyInstrumentor
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor, SpanExporter
from sqlalchemy.ext.asyncio import AsyncEngine
from structlog.typing import EventDict, FilteringBoundLogger, WrappedLogger

from casefile.config import settings

SERVICE_NAME = "casefile-engine"

# The engine's one logger. Data goes in fields: log.info("ai.call_done", model=model).
log: FilteringBoundLogger = structlog.get_logger()


def setup_logging(level: int) -> None:
    """Print readable log lines from this level up, each with its time and the trace it's in."""
    structlog.configure(
        wrapper_class=structlog.make_filtering_bound_logger(level),
        processors=[
            structlog.processors.add_log_level,
            structlog.processors.TimeStamper(fmt="iso", utc=True),
            add_trace_id,
            structlog.dev.ConsoleRenderer(colors=False),
        ],
    )


def add_trace_id(logger: WrappedLogger, method_name: str, event_dict: EventDict) -> EventDict:
    """Add the id of the trace being recorded, so a log line leads to its request's trace."""
    del logger, method_name  # structlog passes them to every processor; this one doesn't need them.
    trace_id = current_trace_id()

    if trace_id is not None:
        event_dict["trace_id"] = trace_id

    return event_dict


def setup_tracing(exporter: SpanExporter | None) -> None:
    """Send every span to the exporter. With no exporter, tracing stays off."""
    if exporter is None:
        return

    resource = Resource.create({"service.name": SERVICE_NAME})
    provider = TracerProvider(resource=resource)
    provider.add_span_processor(BatchSpanProcessor(exporter))
    trace.set_tracer_provider(provider)


def default_exporter() -> SpanExporter | None:
    """Return an OTLP exporter when an endpoint is configured, otherwise None."""
    endpoint = settings.otel_exporter_otlp_endpoint
    if endpoint is None:
        return None

    return OTLPSpanExporter(endpoint=f"{endpoint}/v1/traces")


def trace_database(engine: AsyncEngine) -> None:
    """Record every SQL query as a span inside the request that ran it."""
    SQLAlchemyInstrumentor().instrument(engine=engine.sync_engine)


def current_trace_id() -> str | None:
    """Return the id of the trace being recorded right now, or None outside a trace."""
    span_context = trace.get_current_span().get_span_context()
    if not span_context.is_valid:
        return None

    return format(span_context.trace_id, "032x")
