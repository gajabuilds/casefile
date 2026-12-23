# AI Operations

This document explains how the AI from the [AI Design](../03_ai_design/) is run in production: which model runs each step, how every request is traced, how cost is capped, how a change is released, and how the system learns from admin reviews.

## 1. Lifecycle

Every change to the AI follows the same loop, from a prompt or model change to the next release.

![AI Operations · Lifecycle](ai-operations.png)

| # | Stage | What happens |
|---|---|---|
| 1 | **Change** | A prompt or model changes in the repo, reviewed like any code change. |
| 2 | **Release gate** | CI runs every offline eval. A score drop beyond its threshold blocks the release. |
| 3 | **Serve requests** | The AI Gateway runs the flows with a cost budget, timeouts, a fallback model and prompt caching. |
| 4 | **Trace** | OpenTelemetry records one trace per request, with personal data masked. |
| 5 | **Monitor** | Dashboards and alerts watch cost, time and quality signals. |
| 6 | **Learn** | Cases an admin overrides become new test cases, so the next release is tested on them. |

The sections below follow the same order.

## 2. Prompts and Models

Each AI step has its own prompt file in the repo, versioned like code, for example `extract-facts v3`. One config file names the model for every AI step, so changing a model is a one-line change that goes through the release gate.

Each step gets the smallest model that passes its evals. The first choices are:

| Model | Used for | Why |
|---|---|---|
| **Small** (Claude Haiku) | Scope check, Confirm document, Extract facts | Short tasks that run on every request or file. It reads PDFs and photos, and code checks what it copies |
| **Mid** (Claude Sonnet) | Research, Extract requirements, Check rules, Explain | The main reading and writing work |
| **Large** (Claude Opus) | Reflect, and the judge for subjective evals | Rare calls where careful reasoning matters more than cost |

The release gate confirms or changes these choices. A step moves to a smaller model when that model passes the same evals.

## 3. Release Gate

Every prompt or model change runs the full offline eval set in CI before it can ship.

- **Pass:** every eval scores at or above the last release, within a set threshold.
- **Block:** any eval drops beyond its threshold. The change does not ship until it is fixed.
- **Report:** scores, cost and time for each test case are saved with the release, so two releases can be compared.

## 4. Serving

The AI Gateway applies four controls to every live request:

| Control | How it works |
|---|---|
| **Cost budget** | Each request has a token cap, set at twice the median measured in testing. Over the cap, the flow stops and the case goes to needs review. |
| **Timeouts** | Every model and tool call has a time limit and one retry. |
| **Fallback model** | If the model provider is down or rate-limited, a backup model serves the step. The trace records the switch. |
| **Prompt caching** | Fixed instructions at the start of each prompt are cached, so repeated calls cost less and return faster. |

## 5. Tracing with OpenTelemetry

Every request produces one trace. Each flow step is a span, and each model or tool call inside a step is a child span:

```
document check request              trace
├── confirm document                span
│   └── chat claude-haiku           model call
├── read and extract                span
│   ├── chat claude-sonnet          model call
│   └── quote check                 span
├── check rules                     span
│   └── execute_tool rules.check    tool call
└── explain and return              span
```

Model and tool spans use the OpenTelemetry GenAI semantic conventions, so any OTLP backend can read them. Casefile adds its own attributes for what the standard does not cover:

| Attribute | Example |
|---|---|
| `gen_ai.operation.name` | `chat`, `execute_tool` |
| `gen_ai.request.model` | the model the step asked for |
| `gen_ai.usage.input_tokens` | `4120` |
| `gen_ai.usage.output_tokens` | `380` |
| `casefile.cost_usd` | the cost of the call, from tokens and the provider's price |
| `casefile.prompt_version` | `extract-facts v3` |
| `casefile.retry` | `0` or `1` |
| `casefile.outcome` | `answered`, or `empty` when the model sent nothing and is asked again |
| `casefile.guardrail` | the guardrail that tripped, if any |

The GenAI conventions are still marked as in development, so Casefile pins the version it uses. Traces go through an OpenTelemetry Collector, and the backend is chosen in the infrastructure document.

**Privacy:** spans never contain document text, names or ID numbers. They carry case IDs, document types, counts and scores. The document itself stays in the data store, under its own access rules.

## 6. Monitoring

| Metric | Why it matters | Alert when |
|---|---|---|
| **Cost per request** | Shows spend and catches runaway loops | Above the budget's median by 50% for an hour |
| **Time per request** | Customers wait for document checks | Slower than the target for an hour |
| **Error rate** | Provider outages and broken prompts | Above 2% for 10 minutes |
| **Guardrail trips** per guardrail | A sudden rise means a prompt or input changed | Doubles against last week |
| **Needs-review rate** | Measures how often the AI could not decide | Doubles against last week |
| **Fallback rate** | Shows how often the main model was unavailable | Above 5% for an hour |

## 7. Learning from Reviews

Admins review every case and pipeline the AI produces. When an admin overrides the AI, that case is a sign the AI got something wrong. Each week, these cases are reviewed by hand, and the useful ones are added to the offline test set with the right answer. The next release must pass them, which closes the loop back to the [Release Gate](#3-release-gate).

---

**Previous:** [AI Design](../03_ai_design/) · **Next:** [Data Design](../05_data_design/)
