# The Casefile engine image, in two targets:
#   dev  - live reload and dev tools; compose.yaml mounts the source over it
#   prod - only runtime dependencies, no reload, runs as a non-root user

# ---- base: Python and uv, shared by both targets ----
FROM python:3.12-slim AS base

COPY --from=ghcr.io/astral-sh/uv:0.11 /uv /uvx /bin/

WORKDIR /engine

# Keep the virtual environment outside the source folder, and use it for every command.
ENV UV_PROJECT_ENVIRONMENT=/opt/venv \
    UV_LINK_MODE=copy \
    PATH="/opt/venv/bin:$PATH" \
    PYTHONUNBUFFERED=1

# LiteLLM uses the model price list that ships with its pinned version, instead of fetching one
# from GitHub at start-up.
ENV LITELLM_LOCAL_MODEL_COST_MAP=True

EXPOSE 8000

# ---- dev ----
FROM base AS dev

# pyright runs on Node, which needs libatomic; the slim image leaves it out.
RUN apt-get update \
    && apt-get install --yes --no-install-recommends libatomic1 \
    && rm -rf /var/lib/apt/lists/*

# Dependencies first, so editing code doesn't reinstall them.
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-install-project

COPY src ./src
COPY tests ./tests
RUN uv sync --frozen

# Download pyright's Node once at build time, not on the first `make check`.
RUN pyright --version

CMD ["uvicorn", "casefile.api.app:app", "--host", "0.0.0.0", "--port", "8000", "--reload", "--reload-dir", "src"]

# ---- prod ----
FROM base AS prod

COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

COPY src ./src
RUN uv sync --frozen --no-dev --no-editable

RUN useradd --create-home casefile
USER casefile

CMD ["uvicorn", "casefile.api.app:app", "--host", "0.0.0.0", "--port", "8000"]
