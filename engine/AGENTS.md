# Engine guide

Strict rules for every Python file in `engine/`. They add to the root [AGENTS.md](../AGENTS.md) and never contradict it. The tools below enforce most of them. Where a tool can't, a reviewer does.

## What the engine is

The engine is an installable Python package, `casefile`, with an HTTP API on top. Another system can use it either way:

- **As a library:** `from casefile.builder.main import setup_pipeline`
- **As a service:** run the API and call `/api/v1/...`

The model provider and the database sit behind small `Protocol` interfaces (`ModelClient`, `Store`). A system that plugs in can swap them without touching `builder`, `checker` or `rules`.

## Folder structure

```
engine/
├── Dockerfile                 # two targets: dev (live reload, dev tools) and prod (slim, non-root)
├── pyproject.toml             # dependencies and tool settings: ruff, pyright, pytest
├── uv.lock
├── src/
│   └── casefile/
│       ├── config.py          # every setting and limit, in one place
│       ├── tracing.py         # logging and OpenTelemetry tracing
│       ├── errors.py          # CasefileError and the shared error codes
│       ├── pipeline.py        # what a pipeline is: its statuses, research and requirements; shared by every layer
│       ├── case.py            # what a case is: one customer going through one approved pipeline, with what they uploaded, what was found and the decision
│       ├── background.py      # TaskRunner: runs work after the caller has its answer; used by both parts
│       ├── quote.py           # the quote guardrails: are the model's quoted words in a text, and does a quote stop before its list?
│       ├── ai/                # the only code that talks to a model, and the tools it uses
│       │   ├── client.py      # ModelClient interface and the default implementation
│       │   ├── file_question.py  # a question about a file, a PDF or a photo, and how both are sent
│       │   └── tools/         # tools a step's code calls, grouped by kind
│       │       └── web/       # the web tools, both on Tavily
│       │           ├── mcp.py         # our MCP client: the only code that calls Tavily, with its key
│       │           ├── web_search.py  # the only code that searches the web: Tavily's search tool
│       │           └── page_reader.py # the only code that reads a page's text: Tavily's extract tool
│       ├── builder/           # description of a KYC process → pipeline of checks
│       │   ├── main.py        # the entry points, from setup_pipeline() to approve_pipeline(): run the steps in order
│       │   ├── status_checks.py  # what each of the admin's actions needs of where the pipeline stands
│       │   ├── receive/       # step 1, one folder per step: main.py, prompt.md, schema.py
│       │   ├── research/      # step 2: main.py, schema.py, and prompts/ with plan.md, pick.md
│       │   ├── review/        # the admin's review of step 2's sources: main.py, plain rules; no AI
│       │   ├── save_pages/    # step 3: main.py, saves a copy of each confirmed page; no AI
│       │   ├── extract_requirements/  # step 4: main.py, prompt.md, schema.py; lists each area's requirements
│       │   ├── reflect/       # step 5: main.py, prompt.md, schema.py, fixes.py; fixes step 4's mistakes, asks the admin the rest
│       │   ├── draft_rules/   # step 6: main.py, prompt.md, schema.py; drafts a rule for each requirement, and code checks each fits
│       │   └── approve/       # the admin's edits to the drafted rules, and what approving needs: main.py, plain rules; no AI
│       ├── checker/           # customer documents + pipeline → findings; same shape as builder/
│       │   ├── main.py        # the entry points: start_case(), upload_document() and start_checks(), which runs check_case()
│       │   ├── status_checks.py   # what each of the customer's actions needs of where their pipeline and case stand
│       │   ├── customer_file.py   # opens a customer's upload: the file for the model, each page's text for code
│       │   ├── receive/       # step 1: main.py, File safety: is the file one we accept? No AI
│       │   ├── confirm_document/  # step 2: main.py, prompt.md, schema.py; is it the right document, whole and readable?
│       │   ├── extract_facts/     # step 3: main.py, prompt.md, schema.py, evidence.py; reads each fact, and code checks its quote
│       │   ├── check_rules/       # step 4: main.py, message.py; runs the approved rules on the facts, and words each finding. No AI
│       │   └── <step>/        # one folder per step, as in builder/
│       ├── rules/             # the rules: the rule schema, and each check as a pure function
│       │   ├── registry.py    # each check a rule can use, and the facts and value it needs
│       │   ├── rule.py        # the rule and document schema, and why a rule doesn't fit its check
│       │   └── <operator>.py  # one module per check: not_expired.py, max_age.py, matches_across.py, ...
│       ├── store/             # the only code that saves and reads data
│       │   ├── database/      # Postgres
│       │   │   ├── connection.py  # the shared connection, and create_tables(), run on start
│       │   │   └── tables/    # one module per table, named after it: pipelines.py, cases.py, documents.py, findings.py, decisions.py
│       │   ├── repository/    # saves and reads records, one module per record: pipeline.py, case.py, document.py, finding.py, decision.py
│       │   └── file_store.py  # FileStore: saves and reads files, each page's copy and each upload, in a folder
│       ├── worker.py          # claims queued jobs and runs draft_pipeline or check_case
│       └── api/               # HTTP layer; nothing else imports it, except request models
│           ├── app.py         # creates the FastAPI app and registers routers
│           ├── health.py      # GET /api/v1/health
│           ├── errors.py      # turns errors into HTTP responses
│           └── routes/
│               ├── builder/   # one folder per route, such as setup_pipeline/: route.py, models.py
│               └── checker/   # same shape as builder/
├── tests/                     # mirrors src/casefile/
└── evals/
    ├── builder/
    └── checker/
```

## Toolchain

| Job | Tool | Setting |
|---|---|---|
| Python | 3.12 | |
| Dependencies | uv | `pyproject.toml` + `uv.lock` |
| Format | ruff format | line length 100, double quotes |
| Lint | ruff | rule set below |
| Types | pyright | `strict` |
| Tests | pytest | `pytest-asyncio` for async code |

Ruff rule set: `E, W, F, I, N, D, UP, B, A, C4, SIM, RET, PTH, PL, RUF, ANN, ERA, T20, C90`.

- `D` uses the Google docstring convention.
- `C90` caps cyclomatic complexity at 8.
- `ERA` bans commented-out code. `T20` bans `print`.

A file that fails `make check` is not done.

## Where new code goes

| Adding | Goes in | Also add |
|---|---|---|
| An API route | `api/routes/<part>/<route>/route.py` | its request and response models in `models.py` next to it, test in `tests/api/routes/<part>/<route>/` |
| An AI step | `<part>/<step>/main.py`, called from `<part>/main.py` | its schema in `schema.py` next to it, its guardrails in its `main.py`, tests in `tests/<part>/<step>/`, eval in `evals/<part>/<step>/` |
| A prompt | `<part>/<step>/prompt.md`, or `<part>/<step>/prompts/<name>.md` when the step has more than one | nothing else; the step reads it from its own folder |
| A tool a step uses | `ai/tools/<kind>/<tool>.py`, such as `ai/tools/web/web_search.py`, behind a `Protocol` | its fake in `tests/fakes/`, its test in `tests/ai/tools/<kind>/`, its key and address in `config.py` |
| A rule operator | `rules/<operator>.py` | entry in `rules/registry.py`, test in `tests/rules/test_<operator>.py`, a row in the Data Design's operator table |
| A database table | `store/database/tables/<table>.py` | the functions that save and read it in `store/repository/<record>.py`, its section in the [Data Design](../docs/01_designs/05_data_design/); tables are created on start, no migrations |
| A setting or limit | `config.py` | `.env.example`, with a comment |
| An error type | `errors.py` of the package that raises it | its HTTP mapping in `api/errors.py` |
| A synthetic document | `data/synthetic/<case_name>/` | the expected result for evals |

`<part>` is `builder` or `checker`. Paths are relative to `src/casefile/`, except tests and evals.

Folder and file names are `snake_case`, singular for a module (`rule.py`), plural for a folder of many alike things (`rules/`, `prompts/`).

## File layout

Every module follows this order, with one blank line between sections:

```python
"""Extract facts from a customer document, each with its page and quote."""

from datetime import UTC, datetime

from pydantic import BaseModel

from casefile.ai.client import ask_model
from casefile.config import settings

MAX_PAGES = settings.max_pages_per_document


class Fact(BaseModel):
    """One fact read from a document, with the evidence for it."""

    name: str
    value: str
    page: int
    quote: str


def extract_facts(document: Document) -> list[Fact]:
    """Return every fact in the document that has a supporting quote."""
    pages = read_pages(document)
    facts = ask_model_for_facts(pages)
    return keep_quoted_facts(facts, pages)


def read_pages(document: Document) -> list[Page]:
    ...


def ask_model_for_facts(pages: list[Page]) -> list[Fact]:
    ...


def keep_quoted_facts(facts: list[Fact], pages: list[Page]) -> list[Fact]:
    ...
```

The main function comes first. Its helpers follow in the order it calls them. Private helpers that only one module uses start with `_`.

## Functions

- One job each. Under 30 lines. Complexity 8 or less.
- At most 4 parameters. More than that means the data wants to be a model.
- More than 2 parameters? Make the rest keyword-only with `*`.
- No boolean flag parameters. `send(…, urgent=True)` becomes two functions with clear names.
- No mutable default arguments.
- Return early. Nest at most two levels.
- Return a value or raise. Never return `None` to mean "it failed".
- Don't change arguments in place. Build and return a new value.

## Types

- Every function has full type hints, including `-> None`.
- Built-in generics: `list[str]`, `dict[str, int]`, `X | None`. Never `List`, `Optional` or `Union`.
- No `Any`. If a value truly has no known shape, use `object` and narrow it.
- Fixed sets of values are `StrEnum` or `Literal`, never bare strings.
- Every boundary uses a Pydantic model: API requests and responses, AI output, database rows.
- Models are frozen and strict:

```python
class Finding(BaseModel):
    """A rule result, with the evidence a reviewer needs."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    rule: RuleName
    status: FindingStatus
    document: str
    page: int
    quote: str
```

## Naming

- Functions start with a verb: `extract_facts`, `check_expiry`, `build_case_file`.
- Variables and models are nouns: `facts`, `case_file`, `Finding`.
- Booleans read as a yes/no question: `is_expired`, `has_quote`, `should_retry`.
- Collections are plural: `findings`, not `finding_list`.
- Units go in the name: `timeout_seconds`, `cost_usd`, `max_age_days`.
- No abbreviations, no single-letter names. Loop variables are full words too: `for document in documents`.

## API routes

- One `APIRouter` per route, in `api/routes/<part>/<route>/route.py`, tagged `builder` or `checker`.
- Handlers are thin: read the request, call an entry point in `builder/main.py` or `checker/main.py`, or the store, return the result. No business logic, no model calls, no database queries written inline.
- Every route declares `response_model`, `status_code`, a `summary`, and the error responses it can return. OpenAPI must describe the API fully without reading code.
- Request and response models end in `Request` and `Response`: `CreatePipelineRequest`, `CaseResponse`. They live in the route's `models.py`.
- API models inherit from `ApiModel`, which sets `alias_generator=to_camel`, `populate_by_name=True` and `extra="forbid"`. Python stays snake_case; JSON is camelCase.
- The web app's API types are generated from this OpenAPI schema, so a route change shows up as a type error in the web app.

## Database

The tables, the rule format, jobs and the audit log are described in the [Data Design](../docs/01_designs/05_data_design/). These are the coding rules for working with them.

- Postgres 16, run locally with Docker Compose. SQLAlchemy 2.0 in async mode, with asyncpg.
- Only `store/` talks to the database. Everything else calls the functions in `store/repository/`, such as `get_pipeline(pipeline_id)`.
- Repository functions take and return Pydantic models, never SQLAlchemy rows.
- One table per module in `store/database/tables/`, named after the table: `tables/cases.py`. Its functions go in `store/repository/`, one module per record: `repository/pipeline.py` saves and reads pipelines.
- Writes that belong together happen in one transaction, such as saving a case and queueing its job.
- Approved pipelines and `events` rows are never updated or deleted. The store has no function that could.
- No raw SQL strings, except the job claim query, which needs `FOR UPDATE SKIP LOCKED`.
- Tests use a fresh database for every test: the `test_database` fixture points the store at `casefile_engine_test`, with every table made empty.

## Errors

**Error classes**

All errors inherit from `CasefileError` in `errors.py`. Each one carries an `ErrorCode` and maps to one HTTP status.

| Class | HTTP | Raised when |
|---|---|---|
| `InputError` | 422 | the request is invalid and the user can fix it |
| `NotFoundError` | 404 | a pipeline, case or document id doesn't exist |
| `ConflictError` | 409 | the action doesn't fit the current state, like approving a case twice |
| `AIError` | 502 | the model failed after its retries |
| `SearchError` | 502 | the web search failed, or found no page |
| anything else | 500 | a bug; the response says only "Something went wrong" plus the trace id |

- Error codes live in one `ErrorCode` `StrEnum`. Never type a code as a bare string.
- A package that needs a more specific error subclasses one of these in its own `errors.py`: `UnsupportedFileTypeError(InputError)`.

**Raising**

- The message says what failed and with which id: `f"document {document_id}: page {page} has no readable text"`.
- When converting one error into another, keep the cause: `raise AIError(...) from error`.
- Guardrails that block input raise `InputError` with a code saying which guardrail.

**Catching**

- Never a bare `except` or `except Exception`. Catch the narrowest error you can actually handle.
- Catch only to do something useful: retry, convert, or add context. Never catch only to log and raise again.
- Never swallow an error. `contextlib.suppress` needs a comment saying why ignoring it is safe.

**Retries**

- Only `ai/client.py` retries, and only on transient failures: timeouts, rate limits and 5xx from the model provider.
- Exponential backoff with jitter. The attempt limit comes from `config.py`.
- Output that fails its schema gets one repair attempt, with the validation error sent back to the model. If it fails again, raise `AIError`.
- Input errors are never retried.

**At the edge**

- `api/errors.py` is the only place that turns errors into HTTP responses, using the shared error shape.
- Pydantic validation errors become `InputError` responses with the field that failed.
- The 500 handler logs the full exception with `log.exception`. It's the only place an unexpected error is logged.

## Async

- Route handlers and anything that does I/O are `async`.
- Never call blocking I/O inside `async` code.
- Run independent calls together with `asyncio.gather`, never in a manual loop of awaits.

## Logging and tracing

**Setup**

- Use the logger from `tracing.py`. No `print`, no `logging.getLogger` elsewhere.
- Logs are JSON in production and readable lines in development.
- Every log line carries `trace_id`, and `part`, `step` and `case_id` when they apply. These are added automatically from the request context, never passed by hand.

**Levels**

| Level | Use | Example |
|---|---|---|
| `debug` | detail for local development, off in production | `checker.rule_inputs` |
| `info` | a step finished | `checker.extract_done` |
| `warning` | a problem that was handled | `ai.retry`, `builder.guardrail_blocked` |
| `error` | a request failed and someone should look | `api.unhandled_error` |

**Events**

- Names are `area.event` in snake case: `checker.extract_done`, `ai.call_failed`.
- Data goes in fields, not in the message: `log.info("ai.call_done", model=model, cost_usd=cost)`.
- One `info` per step. Not one per line of code.

**AI calls**

Every model call is logged and traced by `ai/client.py` with: `model`, `prompt_name`, `input_tokens`, `output_tokens`, `cost_usd`, `latency_ms`, `attempt` and `outcome`.

**Never log**

Document text, extracted values, names, dates of birth, full prompts or model replies, API keys. Log ids, counts and sizes instead.

## Style details

- `pathlib.Path`, never `os.path`.
- Timezone-aware UTC times: `datetime.now(UTC)`.
- f-strings for formatting.
- Comprehensions only when they fit on one line and have at most one `if`. Otherwise, a loop.
- No global mutable state. Shared things (settings, the database, the AI client) come through FastAPI dependencies.
- Constants are `UPPER_SNAKE_CASE` at the top of the module or in `config.py`.

## Docstrings and comments

- Every module, class and public function has a docstring.
- One line is the default. Add `Args:` and `Returns:` only when a name isn't enough.
- Comments explain why. "Proof of address must be under 90 days old (KYC policy section 4.2)", not "check the date".

## Tests

**Layout**

```
engine/tests/
├── conftest.py           # fixtures every test uses: settings, test database, fake model
├── factories.py          # make_rule(), make_research() and the rest of what the builder makes
├── findings.py           # make_finding(), make_fact(), make_case(): documents as read, and what the rules found
├── saved_pipelines.py    # pipelines saved in the test database, drafted or approved, and a case started on one
├── uploads.py            # make_pdf() and the other files a customer might upload, and the model's answer about a right one
├── fakes/
│   ├── model_client.py   # FakeModelClient
│   ├── task_runner.py    # FakeTaskRunner: keeps background work until the test runs it
│   ├── web_search.py     # FakeWebSearch: canned pages for each search
│   ├── page_reader.py    # FakePageReader: gives each link the text a test sets, or fails
│   └── tavily.py         # FakeTavily: stands in for call_tavily in the web tools' own tests
├── ai/                   # mirrors src/casefile/ai/
├── rules/                # mirrors src/casefile/rules/
├── builder/              # mirrors src/casefile/builder/
├── checker/              # mirrors src/casefile/checker/
├── store/                # mirrors src/casefile/store/, against the test database
└── api/                  # route tests, one file per API module
```

- `tests/` mirrors `src/casefile/`. `rules/not_expired.py` is tested in `tests/rules/test_not_expired.py`.
- Fixtures used by one folder live in that folder's `conftest.py`.

**Names**

- `test_<function>_<outcome>_when_<condition>`: `test_check_expiry_fails_when_document_is_older_than_90_days`.

**The fake model**

- `FakeModelClient` replaces the real client through FastAPI's `dependency_overrides`. It returns scripted replies by prompt name and records every call.
- Tests assert on what was sent to the model as well as what came back.
- Failure cases are scripted too: a timeout, a rate limit, output that fails its schema.
- `unittest.mock.patch` is only for the edges of the system. Never patch the project's own functions.

**Pure code stays pure**

- Rules take everything they need as arguments, including today's date. A test passes `today=date(2026, 1, 15)` instead of freezing the clock.
- Code that must read the clock gets it from a `clock` dependency, which tests replace.

**Writing tests**

- Use `@pytest.mark.parametrize` for tables of cases, with an `id` for every case.
- Compare whole models where possible: `assert finding == expected_finding`.
- Check errors with `pytest.raises(InputError)` and assert on the error's `code`, not its message.
- Async tests use `pytest-asyncio` in auto mode.

**API tests**

- Call routes through `httpx.AsyncClient`, against a fresh test database for every test.
- Check the status, the response body and, for errors, the `code` in the shared error shape.

**Speed**

- The whole engine suite runs in under 30 seconds.

## Evals

Tests check code. Evals check the AI.

Evals are the release gate from [AI Operations](../docs/01_designs/04_ai_operations/#3-release-gate), run by hand in this demo: a change to a prompt or a model is merged only when the evals score no lower than before.

```
engine/evals/
├── builder/
│   └── <step>/           # one folder per AI step, named like the step's folder in builder/
│       ├── cases.jsonl   # one case per line: the input and the expected result
│       ├── score.py      # how one case is judged right, and the pass rate
│       ├── run.py        # runs every case through the real step; prints the score and the cost
│       └── pages/        # extract_requirements only: the specimen regulation pages its cases read
└── checker/              # same shape as builder/
```

- Run a step's eval with `python -m evals.builder.<step>.run`. `make eval` runs them all.
- Each case states its input and its expected result. Checker cases point at documents in `data/synthetic/`.
- Scorers compare fields exactly: the right documents found, the right status, the quote really on that page.
- A model-as-judge scorer only where code can't compare, like whether a drafted checklist covers the regulation. Its rubric is written in the scorer.
- Every run prints the score per case and the total cost.
- Evals call the real model and cost money. They run on demand with `make eval`, added with the first eval, never as part of `make check`.

