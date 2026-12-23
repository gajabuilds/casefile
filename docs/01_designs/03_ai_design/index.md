# AI Design

This document designs the AI inside Casefile: what each AI step does, how it is checked while it runs, and how it is measured before a release. The components around the AI, including the AI Gateway and the Rules Engine, are in the [System Design](../02_system_design/). Model choice, cost, tracing and releases are in [AI Operations](../04_ai_operations/).

## 1. Principle

**The model reads. Code decides. A person approves.**

The AI turns regulations and documents into structured facts and drafts. It never raises a finding, approves or rejects a customer, or changes a live pipeline. Findings come from the Rules Engine, which is plain code. Every decision is made by an admin.

## 2. How the AI Works

All AI work goes through the AI Gateway, which accepts two kinds of request:

| Request | Sent by | Flow | Result |
|---|---|---|---|
| **Configuration plan request** | Admin, when setting up KYC for a country | [KYC Setup](#3-flow-1-kyc-setup) | A draft pipeline of checks |
| **Document check request** | Customer, when uploading a document | [Document Check](#4-flow-2-document-check) | A status with evidence |

Each flow is a fixed pipeline of small steps. Code runs the steps in order, so the model never decides what happens next. Small steps are cheaper to run, easier to test and easier to debug than one large prompt.

Every step has one of three types:

- **Code:** plain code, no model.
- **AI call:** one call to the model that returns structured JSON.
- **AI + tools:** the step uses tools as well as the model, such as web search. Code calls the tools, and the model reads what they return.

Each step is surrounded by checks:

- **Guardrail:** a check that runs on every live request. It blocks the output, retries the step or sends work to reflection.
- **Objective eval:** a test with a right answer, such as "the same input gives the same plan".
- **Subjective eval:** a quality test graded by a second model against a written rubric.
- **Reflection:** the model takes a second look at a result that a guardrail flagged as wrong.

Evals run **offline**, on a fixed test set before each release, never on live requests. They tell us whether the AI is good enough to ship. Guardrails tell us whether one specific output is safe to use.

## 3. Flow 1: KYC Setup

The admin describes the KYC process they need. It runs in two phases with the admin in between. First the AI researches and shows what it understood and which official pages it found. The admin removes or adds pages, or corrects the description and researches again. Once the admin confirms, the AI drafts a pipeline of checks, each citing one of those pages.

![1st Flow · KYC Setup](flow-1-setup.png)

| # | Step | Type | What it does | Guardrails (live) | Evals (offline) |
|---|---|---|---|---|---|
| 1 | Receive request | Code + AI | Accepts the request | Valid request; Scope, a small AI check that the request is about KYC | Scope accuracy |
| 2 | Research | AI + tools | Picks the KYC areas the request needs, the country's official sites, and the searches for each area. Code runs them on Tavily's search tool, as an MCP client, on those sites first. The model picks the official pages among the results, each with a quote from its text. The admin reviews the areas and pages | Data fence; Coverage check: every check the admin asked for has an area, every area has a search, then a page the search really returned; Quote exists in the page's text | Stable, Faithful, Areas, Authority, Injection test |
| 3 | Save pages | Code + tools | Reads each page the admin confirmed with Tavily's extract tool, as an MCP client, and saves a copy, so every quote can be checked against it later. A page it can't save goes back to the admin, with why | Readable page, Size cap | |
| 4 | Extract requirements | AI call | Reads each saved page once, for every area it was confirmed for, and lists what it requires of the customer for each, in plain words, with the exact quote and page it came from | Data fence; Quote holds its list: a quote that stops at a colon, before the list it opens, goes back to the model once; Quote exists on the saved page, for one of the page's areas | Correct: Found, Quoted, Relevant, Injection test |
| 5 | Reflect | Code + AI | Reviews the requirements as a whole, as a compliance reviewer would. Code notes an area with no requirement, a gap. One model call over the request, its areas and every requirement names what is missing, and requirements that conflict, are unclear, aren't for this request, aren't a check on the customer, are out of date, say more or less than their quote, or repeat each other. Code fixes step 4's own mistakes: it keeps the first of a duplicate, removes a requirement that isn't for this request or isn't a check on the customer, and rewords one that says more than its quote, with the model's rewrite. Each fix is recorded for the admin. The rest become short questions for the admin, on their area or the whole research. It never searches | Data fence; Flags name real requirements, a conflict or duplicate two or more, a missing note none; Fixes are plain code; One pass | Useful flags: Found, Precise, Grounded, Fixable, Short |
| 6 | Draft config | AI call | Right after step 5, turns each requirement into a rule built from six checks: which document and fact it reads, and its value, such as 90 days for "three months". The model names each rule's requirement by number, and code copies that requirement's words, quote and page into the rule, so no source is made up. It also says which customers upload each document, such as "Saudi citizens" for a national ID, or every customer. Code keeps one rule when two requirements need the same check. A requirement no check can test, such as sanctions screening, gets no rule and is listed with why. Step 5's open questions don't stop it. The rules are saved on the pipeline, as a draft | Data fence; Rule fits its check: a known check, a listed document, a fact of the kind the check reads, its value in range, a listed requirement, a unique snake_case id | Valid, Found, Skipped, Asked, Short |

An area is one question KYC asks about the customer, such as `identity` (who are you?), `address` (where do you live?), `income` or `source_of_funds`. Step 2 picks the areas each request needs and gives a reason for each. There is no fixed list: a money transfer app may need no income check, and a company may need `company_ownership`. No list of websites is fixed either: the model names the country's official sites, such as its central bank's, and code searches those first, because the open web is mostly blogs and vendors. An area the sites have nothing on, or nothing the model can quote for it, is searched on the whole web before the model picks again, and it still picks only official pages from the results. Each pick carries a quote from the page's text, and code keeps it only when those words are on the page, so the admin sees evidence, not just a title like "Entire Section". The coverage check is code and only checks shape: the plan has at least one area, each check the admin asked for in so many words, such as "screen them against sanctions lists", names an area that is really in the plan, every area has a search, and every page is one the search really returned, so no page comes from the model's memory. An area still without a page after the whole-web search and its retry is kept, empty, and shown to the admin as "No official page found": the admin sees exactly which area research couldn't cover, and the pages it found for the other areas aren't lost. Whether the areas and pages are the right ones is the admin's call: they review them, remove or add areas and pages, and confirm before anything is saved or drafted.

When a check fails, the flow loops back instead of failing silently:

| Trigger | Goes to | Limit |
|---|---|---|
| Coverage check finds an asked check with no area, an area with no search, or no page | Step 2, told which area is missing | 1 retry; an area still with no page is kept empty, for the admin |
| A page can't be opened, or fails Readable page or Size cap | The admin, with why: remove the page or swap in another link, then confirm again. Pages already saved aren't read again | none: a person decides |
| A quote is not on its saved page | Dropped, and counted in the logs | Every time |
| Step 4's or step 5's model doesn't answer | The admin, with why: the pages stay saved, so confirming again only lists and checks the requirements again | none: a person decides |
| An area has no requirement | The admin, as a gap note on the area: add a page for it | none: a person decides |
| Step 5 finds a mistake in step 4's reading, such as a duplicate | Code fixes it and records the fix, which the admin can open | none |
| Step 5 finds a problem only a person can settle, such as a conflict, or something missing | The admin, as a short question on the area or the whole request, with the requirements and their quotes | none: a person decides |
| A drafted rule doesn't fit its check | Step 6, told which rule and why | 1 retry; a rule still wrong is left out, and its requirement listed as not checked |
| Step 6's model doesn't answer | The admin, with why: the requirements stay listed, so drafting again only drafts the rules | none: a person decides |

The draft pipeline is saved as a draft, never live. The admin reviews and approves it outside the AI.

## 4. Flow 2: Document Check

The customer uploads a document. The AI reads it, and the Rules Engine checks the facts against the approved pipeline.

![2nd Flow · Document Check](flow-2-check.png)

The picture is the first design. Two steps changed when they were built, and the table has them as they are: in step 3 the model gets the whole file, and in step 4 code runs the rules, with no model.

| # | Step | Type | What it does | Guardrails (live) | Evals (offline) |
|---|---|---|---|---|---|
| 1 | Receive request | Code | Accepts the request and the file | Valid request; File safety: a PDF, JPG or PNG by its content, within the size and page limits, that opens without a password | None |
| 2 | Confirm document | AI call | Runs on each file right after it is uploaded. The model looks at the file itself, a PDF or a photo, and says whether it is the document asked for, readable and complete | Wrong, unreadable or incomplete document stops here; Fixed answers: the model picks from set choices, and names a document only by its number on the customer's list | Classification, with files that ask to be accepted |
| 3 | Extract facts | AI call | Runs once the customer submits. The model looks at each file and copies the facts the rules need, each with its value, page and exact words, and leaves out what the file doesn't show | Data fence; Strict schema; Quote exists: the value is in its quote, and the quote is in that page's text. A photo or a scan has no text, so its facts are marked as not double-checked | Correct, Never made up, Injection test |
| 4 | Check rules | Code | Runs the Rules Engine on the facts, for every rule whose documents this customer is asked for. Each rule gives one finding: pass, fix, fail, or review when a fact it compares wasn't found. Each finding has a sentence our code writes, and the page and words it is based on | Code decides: no model takes part, so none can change or skip a finding | None: the unit tests cover every check |
| 5 | Reflect on failures | AI call | Decides whether each failure is real or a misread | At most 1 re-read | Catch rate |
| 6 | Explain and return | AI call | Writes a fix-it suggestion and returns the status. Until it is built, the customer reads step 4's sentence | No verdicts: never says approved or rejected | Clear and kind |

| Trigger | Goes to | Limit |
|---|---|---|
| The document is wrong, unreadable or incomplete | The customer, on that document's row, in words our code writes: they upload another file | Every time |
| Step 2's model doesn't answer | The customer, who uploads the file again | none |
| A quote is not on its page, or doesn't show the value | Step 3, for those facts only, told why | 1 retry. Still not proven counts as not found |
| Step 3's model doesn't answer, or its answer doesn't fit the schema | The customer, who submits again; documents already read aren't read twice | none |
| Step 4 finds something the customer can fix | The customer, on that document's row: they replace it and submit again, and every rule is checked again. Only the new file is read | Every time |
| Reflection finds a misread | Step 3, to extract again | 1 round. Still unsure means needs review |
| The message gives a verdict | Step 6 | 1 retry |

The result is one of three statuses, always with the findings and their evidence:

- **Fixable:** the customer can correct the problem using the fix-it suggestion.
- **Ready for review:** every check passed and the case goes to an admin.
- **Needs review:** the AI could not decide, so an admin looks at it.

## 5. Design Decisions

| Decision | Reason |
|---|---|
| **Code orchestrates the steps, not an agent** | A fixed order is predictable, testable and cheap. The model only does the reading and writing inside each step. |
| **Every fact carries an exact quote** | Code can verify a quote against the source, so invented facts are caught without asking another model. |
| **Every loop has a limit** | Each retry or reflection costs a model call. A limit keeps cost and time per request bounded. |
| **Document text is treated as data** | Documents, web pages and search results can contain hidden instructions. Code wraps text in markers, and the schema check and the tool allowlist limit what an injection could do. A customer's file is sent whole, with no markers to put around it, so step 2's model can only pick from fixed answers: nothing written in a file reaches anyone. In Flow 1 the model calls no tools, so an injection can't make it search or fetch anything. |
| **No RAG in v1** | Regulations for one country and a customer's documents are small enough to read in full. |
| **Web search and page reading over MCP** | Step 2's code calls Tavily's search tool, and step 3's its extract tool, as an MCP client, not through Tavily's own SDK. Another provider with an MCP server can replace it with a new address and key, and no step changes. Code makes the calls, not the model, so the number of searches and reads stays fixed. |

---

**Previous:** [System Design](../02_system_design/) · **Next:** [AI Operations](../04_ai_operations/)
