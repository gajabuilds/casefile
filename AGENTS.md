# AGENTS.md

How to work in this repository. This applies to every contributor, human or AI agent.

Casefile is public portfolio code. Write it so a stranger can open any file and understand it on the first read.

This file holds the rules for the whole repository. Each part has a strict guide of its own, which you read before editing there:

- [engine/AGENTS.md](engine/AGENTS.md): the Casefile engine, in Python
- [web/AGENTS.md](web/AGENTS.md): the web app, in TypeScript and React

## Principles

- **Clarity over cleverness.** Plain code that reads top to bottom beats short code that needs decoding.
- **The engine stands alone.** Any system can plug into it, as a Python library or over its HTTP API. The web app is one client of it, with no special access.
- **Symmetry.** The engine's two parts, `builder` and `checker`, have the same shape everywhere. Learn one, and you know the other.
- **Linear flow.** A reader follows the code from top to bottom without jumping around.
- **Evidence or nothing.** Every AI claim carries the document, page and exact quote it came from.
- **The AI never decides.** It reads, extracts and suggests. Plain code applies the rules. A person approves or rejects.
- **Right-sized.** This is a demo built in three days. Pick the simplest thing that is clean and correct. Don't add a layer, a library or a pattern for a problem we don't have yet.

## Out of scope

Don't build these. If a task seems to need one, stop and ask.

- Login, users, roles or permissions
- Multiple companies on one instance
- Payments, email, notifications
- Real KYC providers or real customer data
- Production hardening: rate limits, backups, scaling, high availability
- API versions beyond `v1`, pagination, idempotency keys

## Folder structure

```
casefile/
├── compose.yaml           # local development: database, engine, web app, trace viewer, proxy
├── Caddyfile              # routes admin., customer., api. and tracing.casefile.localhost to their services
├── Makefile               # the six commands, listed in the README
├── .env.example           # every setting, with safe local defaults
├── engine/                # the Casefile engine: a Python package with an HTTP API
├── web/                   # the web app: screens for the admin and the customer
├── data/
│   └── synthetic/         # specimen documents and their expected results
└── docs/                  # design documents
```

The full tree of each part lives in its own guide: [engine](engine/AGENTS.md#folder-structure), [web](web/AGENTS.md#folder-structure). When a folder is added, that tree is updated in the same change.

**The two parts of the engine**

| Part | Does | Main function |
|---|---|---|
| `builder` | turns an admin's description of a KYC process into a pipeline of checks | `draft_pipeline` |
| `checker` | checks a customer's documents against a pipeline and returns findings | `check_case` |

- `builder` and `checker` mirror each other in the engine's package, its API, its tests and evals, and in the web app's `api/` folder. A new file in one gets its counterpart in the other, or a line in the main module's docstring saying why not.
- Code that belongs together lives together. A step's schema and guardrail sit in the same part as the step.
- Tests and evals live outside the package, in `engine/tests/` and `engine/evals/`, so they don't ship to systems that install the engine. Both mirror the package: the checker's evals are in `engine/evals/checker/`.
- Each folder has one job. If you can't describe it in one line, split it.

## Adding files and folders

Each part has a table of where new code goes: [engine](engine/AGENTS.md#where-new-code-goes) and [web](web/AGENTS.md#where-new-code-goes). These rules apply to both.

**Before adding a file**

- First check whether the code belongs in an existing file. Add a new file only for a new job, or when the existing file would pass its size limit.
- Size limits: 300 lines for a Python module, 120 lines for a React component, 150 lines for any other TypeScript file.

**Before adding a folder**

- A folder holds one idea and at least two files. No folders with a single file, except where symmetry needs one.
- At most four levels deep below `engine/src/casefile/` or `web/src/`.

**Names**

- Name a file or folder after what it does: `expiry.py`, `FindingCard.tsx`.
- Banned names: `utils`, `helpers`, `common`, `misc`, `shared`, `core`, `base`, `manager`, `handler`, `stuff`.
- No version or state in names: no `new_`, `old_`, `v2`, `final`, `temp`.

**Same change, everything together**

- A new code file comes with its test file.
- A new folder is added to the folder tree in the matching `AGENTS.md`.
- A new setting is added to `config.py` and `.env.example`.
- A rename or move updates every import, link and doc that mentions it.
- Remove a file as soon as nothing uses it. No dead code is kept "just in case".

**Imports flow one way**

Code only imports from layers below it. Never sideways between `builder` and `checker`, never upward, with one exception below.

```
engine:  api  →  builder · checker  →  ai · rules · store  →  config · tracing · errors
web:     pages  →  components  →  components/ui
         pages  →  hooks  →  api
         lib is used by anyone and imports nothing from the project
```

- Nothing in the engine imports from `api/`, except a route's request model: the flow it calls may take that model as its input, imported from the route's `models.py`. Responses, routes and anything else in `api/` stay out of reach.
- `builder` never imports from `checker`, and the other way round. Code both need moves down a layer.
- No barrel files. Python folders have no `__init__.py`. No `index.ts` that re-exports a folder.

## Reading order inside a file

Every file follows the same order:

1. Module docstring: one or two lines on what the file does.
2. Imports.
3. Constants.
4. Types and schemas.
5. The main public function.
6. Helper functions, in the order the main function calls them.

A reader starts at the top and never has to scroll up to understand what comes next.

## Main modules

Each part has one main module, `builder/main.py` and `checker/main.py`, with the part's entry points. Each step lives in its own folder, such as `builder/research/`. An entry point is a flat, ordered list of steps, one call each, like the builder's today:

```python
async def setup_pipeline(request: PipelineRequest, background_tasks: TaskRunner) -> Pipeline:
    """Check the admin's request, save it as a new pipeline, and start its research."""
    # 1. Receive request: reject it unless it is a KYC request. A rejected request isn't saved.
    await receive_request(request)

    # Accepted: save it, researching, so the admin can follow its research.
    new_pipeline = NewPipeline(
        country=request.country,
        customer=request.customer,
        product=request.product,
        instruction=request.instruction,
    )
    pipeline = await create_pipeline(new_pipeline)

    # 2. Research, in the background: it takes a minute or two, and the admin polls the pipeline.
    background_tasks.add_task(research_pipeline, pipeline, request)
    return pipeline
```

- No callbacks, event buses or hidden control flow.
- A step takes plain data and returns plain data.
- Retries and reflection loops have a hard limit from `config.py`.

## Functions

- One job per function. Aim for under 30 lines.
- Return early instead of nesting. Nest at most two levels.
- Pass data in, return data out. Avoid changing arguments in place.
- No magic numbers. Limits live in `config.py`, with a comment saying why.

## No dense code

Code is read far more often than it is written. Spend lines to save the reader's effort.

- **One idea per line.** One statement per line. No semicolons joining statements.
- **Name the steps.** If a line calls a function on the result of another call on the result of a third, give the middle results names.
- **Name the conditions.** A condition with more than two parts becomes a named boolean first.
- **No nested ternaries.** A ternary is only for picking between two simple values.
- **No clever one-liners.** No nested comprehensions, no `and`/`or` used for control flow, no walrus operator, no chains of more than three method calls.
- **Paragraphs.** Group a function into short blocks of related lines, separated by a blank line. A block longer than about 6 lines wants a helper.
- **Wrap one per line.** When a call or list doesn't fit on one line, put each argument or item on its own line.
- **Positive conditions.** Write `if is_valid`, not `if not is_invalid`.
- **Named patterns.** A regular expression is a named constant with a comment saying what it matches.

Dense:

```python
return [f for d in docs for f in extract(d) if f.quote and f.page <= len(d.pages) or f.name in REQUIRED]
```

Readable:

```python
facts = []

for document in documents:
    for fact in extract_facts(document):
        if is_supported(fact, document):
            facts.append(fact)

return facts


def is_supported(fact: Fact, document: Document) -> bool:
    """A fact counts only if its quote sits on a page that exists."""
    has_quote = fact.quote != ""
    is_on_real_page = fact.page <= len(document.pages)
    return has_quote and is_on_real_page
```

Dense:

```tsx
{data?.findings?.filter((f) => f.status !== "pass").length ? <Alert>{data.findings.filter((f) => f.status !== "pass").length} issues</Alert> : isLoading ? <Spinner /> : null}
```

Readable:

```tsx
const failedFindings = findings.filter((finding) => finding.status !== "pass");
const hasFailures = failedFindings.length > 0;

if (isLoading) {
  return <Spinner />;
}

return hasFailures && <Alert>{failedFindings.length} issues</Alert>;
```

In JSX, work out values before `return`. The markup only places them.

## Naming

| Kind | Python | TypeScript |
|---|---|---|
| Functions | `extract_facts()`, verb first | `extractFacts()` |
| Variables | `case_file`, `findings`, nouns | `caseFile` |
| Booleans | `is_expired`, `has_quote` | `isExpired` |
| Types | `Finding`, `CheckResult` | `Finding`, `CheckResult` |
| Constants | `MAX_RETRIES` | `MAX_RETRIES` |
| Files | `snake_case.py` | `PascalCase.tsx` for components, `camelCase.ts` otherwise |

- No abbreviations: `document`, not `doc`; `customer`, not `cust`.
- One name per idea across the engine, the web app and the docs. If the docs say "finding", the code says `finding`.

## Comments

- Every file opens with a docstring saying what it does.
- Every public function has a one-line docstring.
- Comments explain **why**, not what. If code needs a "what" comment, rename things until it doesn't.
- Be specific. Write "Bank statements older than 90 days fail the address check", not "handle edge case".
- No commented-out code. No TODOs without a linked issue.

## Imports

Three groups, separated by a blank line, sorted automatically:

1. Standard library
2. Third-party packages
3. This project

Python imports are sorted by ruff. TypeScript imports are sorted by eslint.

## Types

- Python: type hints on every function. Pydantic models at every boundary: API requests, AI output and the database. pyright in strict mode.
- TypeScript: `strict` mode. No `any`.

## AI calls

- Every model call goes through `engine/src/casefile/ai/client.py`. Nothing else imports the model SDK.
- Every call is traced and its cost is logged.
- Prompts live next to their step, never inline in code: `prompt.md` in the step's folder, or a `prompts/` folder when the step has more than one.
- Tools a step uses live in `engine/src/casefile/ai/tools/`, grouped by kind: the web tools, web search and the page reader, are in `ai/tools/web/`. One module per tool, behind a `Protocol` so tests can swap them. Code calls a tool; the model only reads what it returns.
- Every Tavily call goes through `engine/src/casefile/ai/tools/web/mcp.py`, our MCP client. Nothing else imports the MCP SDK or holds the Tavily key.
- AI output is parsed into a Pydantic model. Output that doesn't parse is an error, not a guess.

## Rules

- A rule has two halves. The **operators** (`max_age`, `matches_across`, …) are code in `engine/src/casefile/rules/`. The **rules** built from them are data: drafted by the AI, approved by an admin and stored on the pipeline. See [Data Design](docs/01_designs/05_data_design/#3-rules).
- Operators are pure functions: same input, same output, no AI and no I/O. Each one has tests.
- The AI never writes code. A rule that uses an unknown operator, field or value fails validation and is never saved.

## API design

The HTTP API is how any system, including the web app, uses the engine. The OpenAPI schema the engine generates is the single source of truth, and the web app's types are generated from it.

**Shape**

- REST over JSON. Every route starts with `/api/v1`.
- Resources are plural nouns in kebab-case: `/pipelines`, `/cases`, `/cases/{case_id}/documents`.
- Nest at most one level. `/cases/{case_id}/documents` is fine; `/pipelines/{id}/cases/{id}/documents` is not.
- No verbs in paths. An action becomes a resource you create: approving a case is `POST /cases/{case_id}/decision`, not `POST /cases/{case_id}/approve`.

**Methods**

| Method | Use | Success |
|---|---|---|
| `GET` | read; never changes anything | `200` |
| `POST` | create something, or start work | `201` with the new resource, or `202` if the work runs in the background |
| `PATCH` | change some fields | `200` with the updated resource |
| `DELETE` | remove | `204`, no body |

No `PUT`. Errors use the shared error shape below.

**Background work**

- Anything that calls the model runs in the background. The `POST` returns `202` with the resource and its in-progress status.
- The client polls the resource with `GET` until its status is final.
- A resource doing background work has an in-progress status, `researching` or `drafting` for a pipeline and `checking` for a case or one of its documents. The client polls until the status changes.
- One exception: `POST /pipelines` checks that the request is about KYC before it answers. That check is one small model call of a few seconds, and a rejected request is never saved. So the `POST` answers `422` with the reason, or `202` with the pipeline `researching`.

**Fields**

- JSON fields are camelCase: `caseId`, `createdAt`. Python code stays snake_case; Pydantic converts at the edge.
- Ids are opaque strings with a type prefix: `pip_01J…`, `case_01J…`, `doc_01J…`. Never expose database row numbers.
- Times are ISO 8601 in UTC and end with `At`: `"createdAt": "2026-12-20T09:30:00Z"`. Plain dates are `"2026-12-20"`.
- Units go in the name: `costUsd`, `sizeBytes`, `latencyMs`.
- Enum values are lowercase snake_case strings: `"needs_fix"`.
- Optional fields are always present, set to `null` when empty. A key is never missing. Booleans are never `null`.
- Requests with unknown fields are rejected.

**Lists**

- A list is never a bare array. It's an object with `items`, so fields can be added later without breaking callers:

```json
{ "items": [ ... ] }
```

- No pagination. A demo has a handful of records.
- A single resource is returned as the object itself, not wrapped in `data`.

**Uploads**

- Files are `multipart/form-data` to `POST /cases/{case_id}/documents`.
- Size and type limits live in `config.py` and are listed in the route's OpenAPI description.

**Every response**

- Has an `X-Trace-Id` header matching the engine's trace.

**Routes, first version**

| Part | Method and path | Does |
|---|---|---|
| builder | `POST /pipelines` | admin describes the KYC process; it is checked at once, then research starts (`202`) |
| builder | `GET /pipelines` | list pipelines |
| builder | `GET /pipelines/{pipeline_id}` | one pipeline, with its sources and rules |
| builder | `POST /pipelines/{pipeline_id}/research` | admin researches a pipeline again: Try again with the same words, or Edit request with new words, checked at step 1 first (`202`) |
| builder | `PATCH /pipelines/{pipeline_id}/sources` | admin edits the sources research found: keeps or removes areas and pages, adds pages by link, rewrites the description |
| builder | `POST /pipelines/{pipeline_id}/sources` | admin confirms the sources; every area needs a page. A copy of each page is saved, each area's requirements are listed from it, then the rules are drafted, in the background (`202`) |
| builder | `POST /pipelines/{pipeline_id}/rules` | admin asks for the rules again when drafting stopped; they are drafted from the requirements already listed, in the background (`202`) |
| builder | `PATCH /pipelines/{pipeline_id}/rules` | admin edits the drafted rules: removes one, changes its number, or says who uploads a document. Until the pipeline is approved; after that, a new rule means a new pipeline |
| builder | `POST /pipelines/{pipeline_id}/approval` | admin approves the pipeline, which locks it (`201`) |
| checker | `POST /cases` | customer starts a case on an approved pipeline, and says which of its kinds of customer they are (`201`) |
| checker | `POST /cases/{case_id}/documents` | customer uploads the file for one of their documents, named by its `type`; the same `type` again replaces it. Once submitted, only a document with something to fix can be replaced. The AI then looks at the file, in the background: is it the right document, whole and readable? (`202`) |
| checker | `POST /cases/{case_id}/checks` | customer submits their documents, once every one is confirmed and nothing is left to fix. In the background, the AI reads the facts the rules need from each, then code checks the rules (`202`). The case becomes `needs_fix` when the customer can put something right, or `in_review` for the admin |
| checker | `GET /cases/{case_id}` | the case: who the customer is, its status and its newest documents, each with the facts read from it, and what the customer has to fix. What is for the admin to decide isn't in it |
| checker | `GET /cases` | admin lists every case, newest first, with what it is for and where it stands |
| checker | `GET /cases/{case_id}/findings` | admin reads what every rule found the last time the case was checked, with its evidence, and the decision once there is one |
| checker | `POST /cases/{case_id}/decision` | the admin approves or rejects a case that is `in_review`, with a reason, for good (`201`). The case's status becomes the outcome. The customer sees that, never the reason |

**Naming across the stack**

One action has one name, written in each language's style:

| Route | Engine route handler | Web API call | Web hook |
|---|---|---|---|
| `GET /cases/{case_id}` | `get_case` | `getCase` | `useCase` |
| `GET /pipelines` | `list_pipelines` | `listPipelines` | `usePipelines` |
| `POST /pipelines` | `create_pipeline` | `createPipeline` | `useCreatePipeline` |
| `POST /cases/{case_id}/checks` | `start_checks` | `startChecks` | `useStartChecks` |

Handler verbs come from a fixed set: `list`, `get`, `create`, `update`, `delete`, `start`.

## Errors and logging

The rules both parts follow. Each guide adds the details: [engine](engine/AGENTS.md#errors), [web](web/AGENTS.md#errors).

**A failed check is a result, not an error.**
A blurry upload, an expired passport or a name that doesn't match are findings with a status. They're saved and shown like any other result. Errors are for when the system itself can't do its job.

**Three kinds of error**

| Kind | Example | Who acts |
|---|---|---|
| Input error | a file that isn't a PDF or image, a missing field | the user fixes the request |
| AI error | the model times out, or returns output that fails its schema after a retry | the system retries, then reports |
| System error | a bug, the database is down | a developer |

**Fail loudly, never guess.** If a step can't produce a valid result, it raises. It never returns empty or made-up data to keep going.

**One error shape, everywhere.** Every error response from the API looks like this:

```json
{
  "error": {
    "code": "unsupported_file_type",
    "message": "Only PDF, JPG and PNG files can be uploaded.",
    "traceId": "4bf92f3577b34da6"
  }
}
```

- `code` is a stable snake_case string that code can rely on. `message` is for humans and may change.
- `traceId` links what the user saw to the engine's logs and traces for that request.

**Log once, where it's handled.** Not where it's raised, and not again on the way up.

**Never log personal data.** No document text, extracted values, names or prompts with customer content, even though all data here is synthetic. Log ids, counts and sizes instead.

## Testing

The rules both parts follow. Each guide adds the details: [engine](engine/AGENTS.md#tests), [web](web/AGENTS.md#tests).

**Test behaviour, not implementation.** A test describes what the code does for its caller. Renaming a private helper never breaks a test.

**The layers**

| Layer | Checks | Runs | Amount |
|---|---|---|---|
| Unit | one function or component, no I/O | every change, in seconds | many |
| Integration | an API route, or `draft_pipeline` or `check_case` end to end, with a fake model | every change | some |
| Eval | the real model on synthetic cases, scored | on demand, costs money | a few cases each for builder and checker |

No browser end-to-end tests. The whole app is checked by hand in each demo recording.

**Must have tests**

- Every rule and every guardrail: the pass case, the fail case and the edge case.
- Every API route: the success response, and each error code it can return.
- `draft_pipeline` and `check_case`, end to end, with a fake model.
- In the web app: every component with behaviour, every hook with logic, every helper in `lib/`.

**Not tested:** generated code (`api/schema.ts`, `components/ui/`), and third-party libraries.

**Deterministic, always**

- No real network, no real model, no real clock and no unseeded randomness in tests.
- Every test runs alone, in any order, and passes every time.
- A flaky test is a bug. Fix it or delete it the same day. Never retry it until it passes.

**Habits**

- A bug fix starts with a test that fails because of the bug.
- Test names are sentences about behaviour: `fails when the proof of address is older than 90 days`.
- Arrange, act, assert, separated by blank lines. One behaviour per test.
- Test data is synthetic, built with small factory functions, not large shared fixtures.
- No skipped tests without a linked issue. No `sleep` in tests.
- No coverage target. The "must have tests" list above is the bar.

## Data and secrets

- Synthetic data only. Every document is marked *SPECIMEN – SYNTHETIC TEST DATA*.
- Never commit keys. Settings come from environment variables, listed in `.env.example`.

## Checks

- `make check` runs every check: lint, format, types and tests, for the engine and the web app. Run it before every commit.
- `make eval` runs the AI evals. It calls the real model and costs money, so it runs on demand, not as part of `make check`.

## Commits

- One logical change per commit.
- Format: `Day NN: type(scope) summary`, for example `Day 03: add(ai) model client with tracing`.
