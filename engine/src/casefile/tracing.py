"""OpenTelemetry tracing for the whole engine: where spans go, and what gets traced."""

from opentelemetry import trace
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.instrumentation.sqlalchemy import SQLAlchemyInstrumentor
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor, SpanExporter
from sqlalchemy.ext.asyncio import AsyncEngine

from casefile.config import settings

SERVICE_NAME = "casefile-engine"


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
