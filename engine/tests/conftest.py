"""Settings every test shares."""

import os

# Tests never send traces to a real backend, even inside the dev container where one is set.
os.environ.pop("OTEL_EXPORTER_OTLP_ENDPOINT", None)
