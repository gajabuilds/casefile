"""Tests for tracing: every request is traced, and the trace id comes back to the caller."""

from httpx import ASGITransport, AsyncClient
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter

from casefile.api.app import TRACE_ID_HEADER, create_app
from casefile.store.database.connection import is_database_reachable


async def test_request_returns_the_trace_id_of_its_span() -> None:
    exporter = InMemorySpanExporter()
    provider = TracerProvider()
    provider.add_span_processor(SimpleSpanProcessor(exporter))

    app = create_app(tracer_provider=provider)
    app.dependency_overrides[is_database_reachable] = lambda: True
    transport = ASGITransport(app=app)

    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/api/v1/health")

    trace_ids: set[int] = set()

    for span in exporter.get_finished_spans():
        context = span.context
        if context is not None:
            trace_ids.add(context.trace_id)

    assert int(response.headers[TRACE_ID_HEADER], 16) in trace_ids
