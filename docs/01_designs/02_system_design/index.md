# System Design

This document explains how Casefile is built to deliver the [Business Requirements](../01_business_requirement/). It covers the building blocks, how they work together, and the concerns that cut across them.

## 1. Context And Scope

Casefile sits between a business's customers and its compliance team. Customers submit KYC documents through Casefile. Casefile reads and checks them, and the compliance team makes every decision.

| Actor or system | Relationship with Casefile |
|---|---|
| **Customer** | Uploads documents, fixes errors, raises disputes |
| **Admin** (compliance reviewer) | Configures KYC processes, approves pipelines, reviews cases |
| **Model provider** (external) | Reads documents and drafts pipelines, called only through Casefile's AI gateway |
| **Regulation sources** (external) | Public regulations the Draft agent researches |
| **Search provider** (external) | Tavily. Searches the web for regulation pages, called over MCP by the Draft Worker's code |

Detailed AI design and infrastructure have their own documents.

## 2. Goals And Non-Goals

**Goals**
- One system that supports any KYC process through configuration, not code changes.
- Instant responses for customers and admins, however long document reading takes.
- Every finding traceable to a document, page and exact quote.
- Every case and every pipeline change approved by a person.
- Every admin decision recorded with its reason, so the rules can be improved over time.

**Non-Goals**
- Automated approval or rejection of customers.
- Real customer data. The project uses synthetic data only.
- Face matching, liveness checks or document forgery detection.
- Multi-tenant scale. v1 is designed so it can grow, not built for heavy load.

## 3. Overview

Casefile is a **client–server system with background workers**. Two clients talk to one API. The API handles requests immediately and puts slow work on a queue. Workers process that work through an AI gateway. The AI reads the documents, and code runs the rules engine on what it read. All state lives in one data layer.

![Architecture: one lane per flow](architecture.png)

## 4. Building Blocks

| Block | Responsibility |
|---|---|
| **Customer App** | Guides customers, takes uploads, shows fix-it errors, accepts disputes |
| **Admin Panel** | Sets up KYC processes, approves pipelines, reviews cases and disputes, edits rules, shows cost |
| **API** | Single entry point. Authenticates, validates, stores and responds immediately. Never calls a model. |
| **Queue** | Holds jobs for the workers and keeps them until they finish |
| **Draft Worker** | Runs the Draft agent in two phases: first it finds the official regulation pages, then, once the admin confirms them, it drafts a pipeline and reviews its own draft against those pages |
| **Check Worker** | Runs one case through the AI and keeps the evidence trail. Safe to retry. |
| **AI Gateway** | The only path to the model provider. Picks a text or vision model, handles prompt versions, retries, cost and logging, and runs the AI's tool calls. |
| **Rules Engine** | Turns the facts the AI read into findings, using the approved pipeline config. The Check Worker's code calls it, not the model, so no rule can be skipped. Plain code, so the same facts always give the same findings. |
| **Web Search** | Tavily's search tool, reached as an MCP client. Finds the regulation pages for each KYC area. Code calls it, not the model, so the number of searches stays fixed |
| **Data** | Database, encrypted document store and an append-only audit log |

**Core principle:** the model reads, code decides, a person approves. The AI produces facts with quotes; the rules engine turns them into findings; only an admin produces decisions.

## 5. Key Flows

Each flow has its own lane in the architecture diagram above, and the step numbers match it.

**Setup: configure a KYC process (S1–S6)**
- **S1** The admin submits a process brief and document rules in the Admin Panel.
- **S2** The API queues a `research_sources` job.
- **S3** The Draft Worker picks it up.
- **S4** The AI works out the KYC areas the process needs. Code searches the web for each through Web Search, and the AI picks the official pages among the results. The admin sees the areas and pages, removes, adds or researches again, then confirms. That queues a `draft_rules` job.
- **S5** It drafts the pipeline from the confirmed pages through the AI Gateway, then reviews its own draft against them.
- **S6** The draft is saved. The admin edits and approves it, and it goes live.

**Check: review a customer's case (C1–C6)**
- **C1** The customer uploads documents in the Customer App.
- **C2** The API stores them and queues a `check_case` job.
- **C3** The Check Worker picks it up.
- **C4** It sends the case to the AI Gateway. The AI reads each document and keeps only facts whose quotes are verified on the page.
- **C5** The Check Worker calls the Rules Engine with those facts, and the Rules Engine returns findings. No model takes part.
- **C6** Findings are saved. Fixable problems go back to the Customer App as fix-it errors. Otherwise the case appears in the Admin Panel, where the admin approves or rejects it with a reason.

**Feedback: manual, by the admin**
- Every decision is saved with the admin's reason, including overrides.
- When the admin wants to change the rules, they set up a new pipeline in the Admin Panel, which runs the Setup flow again. The old pipeline is kept as it was.
- Casefile never changes its own rules.

## 6. Interfaces

| Interface | Shape |
|---|---|
| **Clients → API** | HTTPS and JSON. Uploads return a job id; clients follow the job's status. |
| **API → Workers** | Jobs on the queue: `research_sources`, `draft_rules`, `check_case` |
| **Workers → Model provider** | Only through the AI gateway, over HTTPS |
| **Draft Worker → Search provider** | MCP over HTTPS, to Tavily's MCP server, with the key in a header |
| **Check Worker → Rules Engine** | A function call with the facts the AI read. Returns findings. |

## 7. Cross-Cutting Concerns

| Concern | Approach |
|---|---|
| **Security and privacy** | Role-based access (customer sees only their own case). Documents encrypted at rest. Customer data goes to the model provider only, never to other third parties. The setup flow also sends its web searches to the search provider; they name a country, a product and KYC areas, never a customer. |
| **Reliability** | Jobs are retryable and resume from their last saved step. A failed model call never loses an upload. |
| **Auditability** | Every model call, decision and config change goes to an append-only log. Any decision can be traced back through its finding and fact to the exact quote, page and document. |
| **Observability and cost** | Cost and latency recorded per model call, per case and per job. |
| **Quality** | Every pipeline is reviewed and approved by an admin before it runs, and older ones are kept. |

## 8. Alternatives Considered

| Alternative | Why not |
|---|---|
| **Fully autonomous agent** that reads and decides | Not auditable or testable, and it breaks the human-approval goal |
| **Synchronous reading** in the API | Requests would hang for many seconds and fail on timeouts |
| **RAG over customer documents** | A case is small enough to read whole, and retrieval can miss the one line that matters |
| **Hard-coded checks per country** | Every new KYC process would need a code change |
| **Microservices** | Too much operational overhead for v1. The building blocks can be split out later. |

## 9. Later Documents

- **[AI Design](../03_ai_design/):** the two AI flows, with their guardrails, evals and retry limits.
- **[AI Operations](../04_ai_operations/):** models, cost, tracing, releases and monitoring.
- **[Data Design](../05_data_design/):** the database, rules, jobs and the audit log.

---

**Previous:** [Business Requirements](../01_business_requirement/) · **Next:** [AI Design](../03_ai_design/)
