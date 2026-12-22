# Data Design

This document explains where Casefile keeps its data: the database tables, how the KYC rules the AI drafts are stored and versioned, how background jobs are queued, and how every action is recorded. It builds on the [System Design](../02_system_design/), whose Data block it fills in.

## 1. Storage

Casefile keeps everything in one Postgres database, plus a folder for uploaded files.

| Need | Where | Why |
|---|---|---|
| Records | Postgres tables | One dependency, strong types and constraints, JSON columns for rules |
| Uploaded documents and saved regulation pages | Files on disk, behind the `FileStore` interface | Files don't belong in the database. A system that plugs in can swap the folder for object storage. |
| Job queue | A Postgres table | Workers claim jobs safely with `FOR UPDATE SKIP LOCKED`, so no separate queue service is needed |
| Audit log | A Postgres table that is only ever inserted into | Every action stays traceable |

The [System Design](../02_system_design/) calls for an encrypted document store. Casefile only holds synthetic documents, so this demo stores them unencrypted. A real deployment would encrypt them at rest.

## 2. Tables

```mermaid
erDiagram
    pipelines ||--|{ pipeline_versions : "has versions"
    pipeline_versions ||--o{ sources : "cites"
    pipeline_versions ||--o{ cases : "checks"
    cases ||--|{ documents : "has"
    cases ||--o{ findings : "has"
    documents |o--o{ findings : "cited by"
    cases ||--o| decisions : "ends with"
```

`jobs` and `events` point at any record by its id, so they're left out of the diagram.

Every id is a string with a type prefix, such as `case_01J…`. Every time is stored in UTC.

**`pipelines`**: one KYC process, such as "Saudi individual investor".

| Column | Type | Notes |
|---|---|---|
| `id` | text | `pip_…` |
| `country` | text | as the admin gave it, such as `SA` |
| `customer` | text | the kind of customer, as the admin gave it, such as `individual` |
| `product` | text | as the admin gave it, such as `investment account` |
| `instruction` | text | what the admin asked for, in their words |
| `status` | text | `researching`, `sources_ready` (waiting for the admin's review), `saving_pages` (the admin confirmed; a copy of each page is being saved), `extracting` (every page is saved; each area's requirements are being listed, then checked), `requirements_ready` or `failed` |
| `error_code` | text, nullable | why research failed, or why saving the pages or listing their requirements stopped: `ai_unavailable`, `search_unavailable`, `interrupted` (the engine stopped first) or `engine_error`. Set when `status` is `failed`, or `sources_ready` when saving or listing handed the sources back; otherwise empty |
| `research` | JSON, nullable | what research found: its intent, and the KYC areas it picked, each with a reason and its pages. Each page has the AI's reason and a quote from its text, which code checked is on the page (null on pages saved before research quoted them), and its `origin`: `ai`, or `admin` for a page the admin added at review, which has no reason or quote yet. Each page also has its `status` and `problem`, as in `sources` below: `pending` until saving reads it, then `saved`, or `blocked` with `unreachable`, `too_short` or `too_long`. Once every page is saved, each area has its `requirements`: each a plain `description`, a `quote` and the `url` of the saved page it is quoted from, kept only when code found the quote on that saved copy; empty until then. Each area also has step 5's `notes`: each a `kind` (`gap`, `missing`, `conflict`, `unclear`, `not_for_this_request`, `not_a_customer_check`, `out_of_date`, `not_what_the_page_says` or `duplicate`), a short `note` the admin reads first, its `detail` (why; null on notes saved before it existed), `isFixed` (true when code already fixed it), and copies of the requirements it is about, as they were before any fix; empty when there is nothing to settle. The research has `notes` of the same shape, for something asked for that no area covers, and every fix code made. The admin's review replaces it, while the status is `sources_ready`; empty until research finishes |
| `created_at` | timestamp | |

This is the pipeline as built so far: research, the admin's review, saved pages and their requirements. Drafting and approval add their columns, such as `name`, when they're built, and the tables below come with them. Until then, each saved page is a file at `pages/{pipeline_id}/{hash of its link}.txt` in the `FileStore`, its status sits on the page in `research`, and each area's requirements and notes sit on the area. The notes are what `review_notes` below will hold, once versions exist.

**`pipeline_versions`**: one draft or approved set of rules for a pipeline.

| Column | Type | Notes |
|---|---|---|
| `id` | text | `pv_…` |
| `pipeline_id` | text | |
| `number` | integer | 1, 2, 3… within the pipeline |
| `description` | text | what the admin asked for; the admin may correct it before drafting |
| `research` | JSON, nullable | what the AI understood: its intent, and the KYC areas it picked, each with a reason. The pages it found go in `sources` |
| `documents` | JSON | the document types this version accepts, which are required, and their formats |
| `rules` | JSON | the rules, in the format in [section 3](#3-rules) |
| `status` | text | `researching`, `sources_ready`, `drafting`, `draft`, `approved` or `failed` |
| `review_notes` | JSON, nullable | what the AI couldn't settle: gaps, conflicts between sources, and requirements dropped for having no exact quote |
| `error_code` | text, nullable | why research or drafting failed, such as `ai_unavailable`; set only when `status` is `failed` |
| `cost_usd` | number, nullable | what the AI calls for this version cost, research and drafting together |
| `created_at` | timestamp | |
| `approved_at` | timestamp, nullable | |

**`sources`**: a regulation page the AI found or the admin added. The admin reviews them before drafting, and every rule cites a saved one.

| Column | Type | Notes |
|---|---|---|
| `id` | text | `src_…` |
| `pipeline_version_id` | text | |
| `url` | text | where the page was found |
| `title` | text | |
| `area` | text | the KYC area it covers, as named in the research ([AI Design, step 2](../03_ai_design/#3-flow-1-kyc-setup)), such as `identity`. A page that covers two areas has a row for each |
| `reason` | text, nullable | why the AI picked the page, for the admin to read; empty for the admin's own pages |
| `quote` | text, nullable | words from the page that show it fits its area, checked against the page's text; empty for the admin's own pages |
| `origin` | text | `ai` or `admin`. Researching again replaces the AI's sources and keeps the admin's |
| `status` | text | `pending` (found by the AI or added by the admin, not saved yet), `saved`, or `blocked` when it can't be used |
| `problem` | text, nullable | why a `blocked` page can't be used: `unreachable` (it couldn't be opened), `too_short` (too few words to be a regulation, such as an error page) or `too_long` (past the size cap) |
| `file_path` | text, nullable | the saved copy, so quotes can be checked even if the page changes; empty when `blocked` |
| `fetched_at` | timestamp | |

**`cases`**: one customer going through one pipeline version.

| Column | Type | Notes |
|---|---|---|
| `id` | text | `case_…` |
| `pipeline_version_id` | text | the exact rules this case is checked against |
| `status` | text | `collecting`, `checking`, `needs_fix`, `in_review`, `approved` or `rejected` |
| `check_count` | integer | how many times the checks have run |
| `created_at`, `updated_at` | timestamp | |

**`documents`**: one uploaded file.

| Column | Type | Notes |
|---|---|---|
| `id` | text | `doc_…` |
| `case_id` | text | |
| `type` | text | one of the types the case's pipeline version accepts, such as `passport` or `proof_of_address` |
| `file_path` | text | where the `FileStore` keeps the file |
| `content_type` | text | `application/pdf`, `image/jpeg` or `image/png` |
| `size_bytes`, `page_count` | integer | |
| `uploaded_at` | timestamp | |

**`findings`**: the result of one rule on one case.

| Column | Type | Notes |
|---|---|---|
| `id` | text | `fnd_…` |
| `case_id` | text | |
| `check_number` | integer | which run produced it; the case shows the latest |
| `rule_id` | text | the rule's id within the pipeline version |
| `status` | text | `pass`, `fix`, `fail` or `review` |
| `message` | text | what a person reads |
| `document_id`, `page`, `quote` | nullable | the evidence; every `fail` and `fix` finding has it |
| `created_at` | timestamp | |

**`decisions`**: the admin's final call on a case.

| Column | Type | Notes |
|---|---|---|
| `id` | text | `dec_…` |
| `case_id` | text | unique: one decision per case |
| `outcome` | text | `approved` or `rejected` |
| `reason` | text | required |
| `decided_at` | timestamp | |

**`jobs`**: slow work waiting for a worker.

| Column | Type | Notes |
|---|---|---|
| `id` | text | `job_…` |
| `kind` | text | `research_sources`, `draft_rules` or `check_case`, named after the function the worker runs |
| `subject_id` | text | the pipeline version or case the job works on |
| `status` | text | `queued`, `running`, `done` or `failed` |
| `attempts` | integer | |
| `error_code` | text, nullable | set when the job fails |
| `created_at`, `started_at`, `finished_at` | timestamp | |

**`events`**: the audit log.

| Column | Type | Notes |
|---|---|---|
| `id` | text | `evt_…` |
| `at` | timestamp | |
| `actor` | text | `admin`, `customer` or `system` |
| `action` | text | such as `pipeline.approved`, `case.checked`, `case.decided` |
| `subject_id` | text | the record the action was on |
| `details` | JSON | ids, counts and statuses only; never document content or personal data |

## 3. Rules

A rule has two halves, kept in different places.

- **The logic** is code. A small set of operators lives in the engine's `rules/` folder. Each one is a pure function with tests.
- **The configuration** is data. The AI drafts it for each pipeline, the admin edits and approves it, and it's stored in `pipeline_versions.rules`.

One rule looks like this:

```json
{
  "id": "proof_of_address_recent",
  "description": "Proof of address must be under 90 days old",
  "operator": "max_age",
  "field": "proof_of_address.issue_date",
  "value": { "days": 90 },
  "severity": "fix",
  "source": { "sourceId": "src_01J…", "quote": "…" }
}
```

The first operators:

| Operator | Checks | Example |
|---|---|---|
| `required_document` | a document type was uploaded | a passport is required |
| `not_expired` | a date is still in the future | the passport hasn't expired |
| `max_age` | a date is recent enough | proof of address under 90 days old |
| `matches_across` | a field is the same on every document | the name on every document matches |
| `within_tolerance` | two numbers are close enough | payslip salary within 5% of the monthly bank credit |
| `present` | a fact exists in a document | the source-of-funds note explains the large deposit |

This split keeps the AI in its place:

- **The AI can write new rules but can't write code.** Any rule built from these operators works with no code change. A rule with an unknown operator, an unknown field or a bad value fails validation and is never saved.
- **Rules give the same answer every time.** The same documents always produce the same findings, so evals and audits are exact.
- **Every rule has a source.** It points at a saved page in `sources` and quotes the line it came from, so the admin can see why it exists. The quote is checked against the saved page before the rule is stored.

## 4. Versions

- An approved pipeline version never changes. Editing it creates a new version, starting as a `draft`.
- Approving a version makes it the pipeline's `current_version_id`. New cases use it; cases already open keep the version they started with.
- A finding always traces back to the exact rule and version that produced it.

This matches the rule in the [README](../../../README.md): Casefile never changes its own rules. Only an admin approving a new version does.

## 5. Jobs

1. The API saves the record and inserts a `queued` job in the same transaction, so a job never exists without its record, or the other way round.
2. A worker claims the oldest queued job with `SELECT … FOR UPDATE SKIP LOCKED` and marks it `running`. Two workers never take the same job.
3. When the work finishes, the worker marks the job `done` or `failed` and updates the record's status.
4. A job that fails for a temporary reason goes back to `queued`, up to the attempt limit in the engine's settings.

The [System Design](../02_system_design/) shows a Draft Worker and a Check Worker. In this demo they're one worker process that runs both kinds of job.

Until drafting is built, research and the saving of pages run without a job: the API process runs them in the background once it has answered the admin, and saves the result on the pipeline. A restart stops them, so on start the engine marks every pipeline still `researching` as `failed`, and every pipeline still `saving_pages` back to `sources_ready`, both with `interrupted`. The admin tries again, or confirms again. The `jobs` table and the worker come with drafting.

## 6. Audit Log

Every action by a person or the system adds one row to `events`: a pipeline drafted or approved, a document uploaded, checks run, a case decided. Rows are only ever inserted, never updated or deleted.

Events carry ids, counts and statuses, never document content or personal data. Together with the trace id on every request, they show who did what, when and with which pipeline version.

---

**Previous:** [AI Operations](../04_ai_operations/)
