# Data Design

This document explains where Casefile keeps its data: the database tables, how the KYC rules the AI drafts are stored and changed, how background jobs are queued, and how every action is recorded. It builds on the [System Design](../02_system_design/), whose Data block it fills in.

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
    pipelines ||--o{ sources : "cites"
    pipelines ||--o{ cases : "checks"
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
| `status` | text | `researching`, `sources_ready` (waiting for the admin's review), `saving_pages` (the admin confirmed; a copy of each page is being saved), `extracting` (every page is saved; each area's requirements are being listed, then checked), `drafting` (the requirements are listed; the rules are being drafted from them), `requirements_ready` (drafting stopped; the admin asks for the rules again), `draft` (the rules are drafted, in `rule_set`, for the admin to edit and approve), `approved` (the admin approved them; the pipeline never changes again) or `failed` |
| `error_code` | text, nullable | why research failed, or why saving the pages, listing their requirements or drafting the rules stopped: `ai_unavailable`, `search_unavailable`, `interrupted` (the engine stopped first) or `engine_error`. Set when `status` is `failed`, `sources_ready` when saving or listing handed the sources back, or `requirements_ready` when drafting handed the requirements back; otherwise empty |
| `research` | JSON, nullable | what research found: its intent, and the KYC areas it picked, each with a reason and its pages. Each page has the AI's reason and a quote from its text, which code checked is on the page (null on pages saved before research quoted them), and its `origin`: `ai`, or `admin` for a page the admin added at review, which has no reason or quote yet. Each page also has its `status` and `problem`, as in `sources` below: `pending` until saving reads it, then `saved`, or `blocked` with `unreachable`, `too_short` or `too_long`. Once every page is saved, each area has its `requirements`: each a plain `description`, a `quote` and the `url` of the saved page it is quoted from, kept only when code found the quote on that saved copy; empty until then. Each area also has step 5's `notes`: each a `kind` (`gap`, `missing`, `conflict`, `unclear`, `not_for_this_request`, `not_a_customer_check`, `out_of_date`, `not_what_the_page_says` or `duplicate`), a short `note` the admin reads first, its `detail` (why; null on notes saved before it existed), `isFixed` (true when code already fixed it), and copies of the requirements it is about, as they were before any fix; empty when there is nothing to settle. The research has `notes` of the same shape, for something asked for that no area covers, and every fix code made. The admin's review replaces it, while the status is `sources_ready`; empty until research finishes |
| `rule_set` | JSON, nullable | the rules drafted for the pipeline, with the admin's edits, in the shape below; empty until they are drafted, and again once the admin researches again |
| `created_at` | timestamp | |
| `approved_at` | timestamp, nullable | when the admin approved the pipeline; empty until they do |

This is the pipeline as built so far: research, the admin's review, saved pages, their requirements, the drafted rules and their approval. A `name`, the `cost_usd` of the AI calls and the tables below aren't built yet, except `cases`, `documents`, `findings` and `decisions`. Until then, each saved page is a file at `pages/{pipeline_id}/{hash of its link}.txt` in the `FileStore`, its status sits on the page in `research`, and each area's requirements and notes sit on the area.

The `rule_set` holds three lists:

| Field | Holds |
|---|---|
| `documents` | the documents the customer uploads, each with a `name`, a `description` the customer reads, `only_for`, the customers who upload it, such as "Saudi citizens", or empty for every customer, and its `facts`, each a `name` and a `kind`: `date`, `number` or `text` |
| `rules` | the rules, in the format in [section 3](#3-rules) |
| `unchecked` | the requirements no rule checks, each with its `area`, the `requirement` and the `reason`, such as sanctions screening, which no document check can test |

**`sources`**: a regulation page the AI found or the admin added. The admin reviews them before drafting, and every rule cites a saved one.

| Column | Type | Notes |
|---|---|---|
| `id` | text | `src_…` |
| `pipeline_id` | text | |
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

**`cases`**: one customer going through one pipeline.

| Column | Type | Notes |
|---|---|---|
| `id` | text | `case_…` |
| `pipeline_id` | text | the pipeline whose rules this case is checked against |
| `customer_groups` | JSON | which of the pipeline's kinds of customer this one is, as a list of its documents' `only_for` words, such as "Foreign residents"; empty when none fits. The customer uploads the documents for every customer, and those for these groups |
| `status` | text | `collecting`, `checking`, `needs_fix`, `in_review`, `approved` or `rejected` |
| `error_code` | text, nullable | why the last check stopped and handed the documents back, `collecting` again: `ai_unavailable`, `interrupted` (the engine stopped first) or `engine_error`. Cleared when the customer submits again |
| `check_count` | integer | how many times the checks have run |
| `created_at`, `updated_at` | timestamp | |

A case starts only on an approved pipeline, so its rules never change under it. So far a case is started, `collecting`, and the customer uploads its documents, each looked at on its own. Once all are confirmed they submit them: the case is `checking` while the facts are read from each document and the rules are checked. It is then `needs_fix` when the customer can put something right, and they replace those documents, and no others, before they submit again. Otherwise it is `in_review`, for the admin. Their decision makes it `approved` or `rejected`, for good: no file can be replaced after that. `check_count` and `updated_at` aren't built yet.

**`documents`**: one uploaded file.

| Column | Type | Notes |
|---|---|---|
| `id` | text | `doc_…` |
| `case_id` | text | |
| `type` | text | which of the pipeline's documents it is, by name, such as `passport` or `proof_of_address`. It must be one this customer is asked for |
| `file_name` | text | what the customer called the file, only to show it back to them |
| `file_path` | text | where the `FileStore` keeps the file: `uploads/{case_id}/{a new id}.pdf`, never the customer's own name for it |
| `content_type` | text | `application/pdf`, `image/jpeg` or `image/png` |
| `size_bytes`, `page_count` | integer | a photo is one page |
| `uploaded_at` | timestamp | |
| `status` | text | what Confirm document says: `checking` until the AI has looked at the file, then `confirmed`, `wrong_document`, `unreadable`, `incomplete`, or `check_failed` when the AI gave no answer. Only a `confirmed` file counts as done |
| `looks_like` | text, nullable | for a `wrong_document`, the customer's other document it looks like, such as `iqama_statement`; empty when it is none of them |
| `facts` | JSON, nullable | what was read on it, once the customer submits; empty until then. One entry for each fact the pipeline's rules need from this document: its `name` and `kind`, a `status`, and its `value`, `page` and `quote`. The `status` is `verified` (code found the quote on that page), `unverified` (a photo or a scan, with no text for code to look in) or `not_found`, which has no value, page or quote. A date is written `2027-11-30`, a number `14000.50`, and text in the document's own words |

A customer who picked the wrong file uploads the right one, and the newest file of each type counts. The older ones are kept, so a finding can always point at the file it was made from.

**`findings`**: the result of one rule on one case.

| Column | Type | Notes |
|---|---|---|
| `id` | text | `fnd_…` |
| `case_id` | text | |
| `check_number` | integer | which run produced it, from 1; the case shows the latest, and the earlier ones are kept |
| `position` | integer | its place in that run: findings are listed in the order of the rules |
| `rule_id` | text | the rule's id within the pipeline |
| `status` | text | `pass`; `fix`, the customer can put it right; `fail`, the admin must look; or `review`, a fact the rule compares wasn't found, so nobody can tell. A rule that isn't met gets its own `severity` |
| `message` | text | what a person reads, written by code, such as "The iqama expired on 30 Nov 2025." |
| `evidence` | JSON | each document the rule read, two when it compares them: its name as `document`, its `document_id`, and the `page` and `quote` of its fact. Both are empty when the rule reads no fact, or the fact wasn't found |
| `created_at` | timestamp | |

**`decisions`**: the admin's final call on a case.

| Column | Type | Notes |
|---|---|---|
| `id` | text | `dec_…` |
| `case_id` | text | unique: one decision per case |
| `outcome` | text | `approved` or `rejected`; the case's `status` becomes the same word, in the same transaction |
| `reason` | text | required, even to approve; only the admin sees it |
| `decided_at` | timestamp | |

**`jobs`**: slow work waiting for a worker.

| Column | Type | Notes |
|---|---|---|
| `id` | text | `job_…` |
| `kind` | text | `research_sources`, `draft_rules` or `check_case`, named after the function the worker runs |
| `subject_id` | text | the pipeline or case the job works on |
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
- **The configuration** is data. The AI drafts it for each pipeline, the admin edits and approves it, and it's stored in `pipelines.rule_set`.

One rule looks like this:

```json
{
  "ruleId": "proof_of_address_recent",
  "description": "Proof of address is at most three months old.",
  "operator": "max_age",
  "document": "utility_bill",
  "fact": "issue_date",
  "compareDocument": null,
  "compareFact": null,
  "maxAgeDays": 90,
  "tolerancePercent": null,
  "severity": "fix",
  "source": {
    "area": "address",
    "requirement": "Proof of address must be dated within the last three months.",
    "quote": "proof of address must be dated within the last three months",
    "url": "https://…"
  }
}
```

A rule reads one fact on one document, or compares it with a fact on a second document. Each check takes the fields it needs and no others, as `rules/registry.py` lists them. `severity` is `fix` when the customer can put it right, such as by uploading a newer bill, or `fail` when the admin must look.

A rule runs only on the customers who upload every document it reads. A national ID that is only for Saudi citizens is never asked of a foreign resident, so that customer isn't failed for having none. What the customer is told to upload is written by code from the same documents and rules, so the guide and the checks can't disagree.

The first operators:

| Operator | Checks | Reads | Example |
|---|---|---|---|
| `required_document` | a document type was uploaded | the document | a passport is required |
| `not_expired` | a date hasn't passed; the last day still counts | a date | the passport hasn't expired |
| `max_age` | a date is recent enough, and not in the future | a date, and `maxAgeDays` | proof of address under 90 days old |
| `matches_across` | a fact is the same on two documents; for text, the same words, whatever their order and capitals | a fact on each, of the same kind | the name on the bill matches the passport |
| `within_tolerance` | two numbers are close enough | a number on each, and `tolerancePercent` | payslip salary within 5% of the monthly bank credit |
| `present` | a fact exists in a document | any fact | the source-of-funds note explains the large deposit |

`rules/` holds the rule schema, what each check needs, and each check as a pure function. The checker's step 4 hands them the facts read from a customer's documents.

This split keeps the AI in its place:

- **The AI can write new rules but can't write code.** Any rule built from these operators works with no code change. A rule with an unknown operator, document or fact, a fact of the wrong kind, or a bad value fails validation and is never saved.
- **Rules give the same answer every time.** The same documents always produce the same findings, so evals and audits are exact.
- **Every rule has a source.** It names the requirement it checks, with that requirement's quote and page, so the admin can see why it exists. Code copies the source from the requirement, whose quote step 4 already found on the saved page, so the AI can't make one up.

## 4. Changing the rules

A new rule means a new pipeline. There are no versions.

- Until a pipeline is approved, the admin can edit its rules or research it again. An edit removes a rule, changes its number, or says which customers upload a document. A removed rule's requirement moves to `unchecked`, to check by hand, and a rule's quote can't be edited.
- An approved pipeline never changes. To change a rule, the admin sets up a new pipeline and approves it. New customers go through the new one.
- The old pipeline is kept. A case stays on the pipeline it started with, so a finding always traces back to the exact rule that produced it.

This matches the rule in the [README](../../../README.md): Casefile never changes its own rules. Only an admin approving a new pipeline does.

## 5. Jobs

1. The API saves the record and inserts a `queued` job in the same transaction, so a job never exists without its record, or the other way round.
2. A worker claims the oldest queued job with `SELECT … FOR UPDATE SKIP LOCKED` and marks it `running`. Two workers never take the same job.
3. When the work finishes, the worker marks the job `done` or `failed` and updates the record's status.
4. A job that fails for a temporary reason goes back to `queued`, up to the attempt limit in the engine's settings.

The [System Design](../02_system_design/) shows a Draft Worker and a Check Worker. In this demo they're one worker process that runs both kinds of job.

The `jobs` table and the worker aren't built yet. Until they are, the API process runs the setup's work in the background once it has answered the admin, and saves the result on the pipeline. A restart stops that work, so on start the engine hands it back with `interrupted`: a pipeline still `researching` becomes `failed`, one still `saving_pages` or `extracting` goes back to `sources_ready`, and one still `drafting` goes back to `requirements_ready`. The admin then tries again, confirms again, or asks for the rules again.

## 6. Audit Log

Every action by a person or the system adds one row to `events`: a pipeline drafted or approved, a document uploaded, checks run, a case decided. Rows are only ever inserted, never updated or deleted.

Events carry ids, counts and statuses, never document content or personal data. Together with the trace id on every request, they show who did what, when and with which pipeline.

---

**Previous:** [AI Operations](../04_ai_operations/)
