<p align="center"><img src="assets/logo.svg" alt="Casefile" width="560"></p>

# Casefile

Casefile is an AI agent that checks a customer's KYC documents for a compliance team. A business describes its KYC process once; Casefile turns it into a checklist, guides each customer, catches fixable mistakes on the spot, and hands the reviewer a case file where every finding cites its page and quote. A person makes every decision.

**Status: being built in public.** Days 0–2 were design. What works today is the admin's whole setup: an admin describes a KYC process, and Casefile checks it is about KYC, finds the official pages for each area it needs, lets the admin review those pages, saves a copy of each, lists what each page requires, quoting the page's own words, and drafts a rule for each requirement a document can prove. The admin then edits the rules and approves the pipeline, which locks it. On the customer side, a customer opens the pipeline's link, says which kind of customer they are, gets a case that lists the documents they need, and uploads a file for each. Within seconds the AI says whether the file is the right document, whole and readable, so a wrong or blurry one is replaced on the spot. Once every document is confirmed the customer submits them, and the AI reads the facts the rules need, such as an expiry date, each with its page and exact words, which code looks for on that page. Plain code then checks those facts against the approved rules. When the customer can put something right, such as an expired Iqama, they are told what it is, replace that document and submit again. Everything else waits for the admin. They see what every check found, each with the page and exact words it is based on, then approve or reject the customer with a reason.

## The problem

Before a customer can invest money, a regulated app has to know who they are and where their money comes from. That's KYC (know your customer).

Each new customer sends a few documents: a passport, a proof of address, a bank statement, a salary letter, and a note on where their money comes from. A compliance reviewer then checks them by hand:

- Is anything missing or expired? Is the proof of address older than three months?
- Do the name, date of birth and address match across every document?
- Does the salary in the letter match what reaches the bank account?
- Does the source of funds explain the big deposit?

It is slow and repetitive, and one missing document starts a back-and-forth by email. Meanwhile the customer waits days to start investing.

AI can read these documents in seconds. But in compliance, an AI that summarises without proof is worse than no AI. Every claim has to point to the page it came from, and the model must never approve or reject a person.

## What Casefile will do

- **Setup, once per KYC process.** The admin describes the country, customer type and documents. Casefile researches the regulations and drafts a pipeline of checks with sources. The admin edits and approves it.
- **Run, for every customer.** The customer uploads documents. Casefile reads them, verifies every fact against its page, and runs the rules. Fixable problems go straight back to the customer as clear errors.
- **Review.** The admin, the compliance reviewer, gets a case file: each finding with its document, page and exact quote. They approve or reject, with a reason. Customers can dispute a result.
- **Feedback, by hand.** Every decision is saved with its reason. The admin uses them to write better rules, in a new pipeline. Casefile never changes its own rules.

Every model call and its cost is logged.

## How it's built

Casefile has two parts:

- **[`engine/`](engine/)**: the Casefile engine, a Python package with an HTTP API. Any system can plug into it, as a library or as a service. Inside it, the **builder** drafts a KYC pipeline from an admin's description, and the **checker** checks a customer's documents against it.
- **[`web/`](web/)**: the web app, with screens for the admin and the customer. It's one client of the engine's API, with no special access.

| Layer | Choice |
|---|---|
| Engine | Python 3.12, FastAPI, Pydantic |
| AI | Claude, through one client that traces and costs every call |
| Web search | Tavily, through its MCP server, with the engine as the MCP client |
| Data | Postgres 16: records, rules, job queue and audit log; uploaded files on disk |
| Web app | React, Vite, Tailwind, shadcn/ui, TanStack Query |
| Tracing | OpenTelemetry |

## Run it locally

You need Docker, an [Anthropic API key](https://platform.claude.com/) for the model and a [Tavily API key](https://tavily.com/) for the web search; Tavily's free plan has 1,000 searches a month. Then:

```bash
make dev
```

The first run creates `.env` from `.env.example`. Put both keys in it, then run `make dev` again so the engine reads them.

This starts every service, and code changes reload live:

| Service | Address |
|---|---|
| Web app, for the admin | http://admin.casefile.localhost |
| Web app, for the customer | http://customer.casefile.localhost, through the link on an approved pipeline |
| Engine API and its docs | http://api.casefile.localhost |
| Trace viewer (Jaeger) | http://tracing.casefile.localhost |
| Postgres | localhost:5433 |

Every `*.localhost` name points at your own machine, so these work with no setup. A small proxy, Caddy, routes each name to its service.

Everything runs in Docker. These are all the commands:

| Command | Does |
|---|---|
| `make dev` | start everything, with live reload |
| `make down` | stop everything; the database keeps its data |
| `make logs` | follow the logs of every service |
| `make shell s=engine` | open a shell in a service: `engine`, `web`, or `db` for psql |
| `make check` | run every check: lint, format, types and tests |
| `make eval` | run the AI evals on the real model and web search; costs a few cents |
| `make reset` | delete the database and start fresh |

Docker here is for local development. Each part's Dockerfile also has a `prod` target, a slim image without live reload, but this demo isn't deployed anywhere.

## Design

1. [Business Requirements](docs/01_designs/01_business_requirement/): who it's for and how it works
2. [System Design](docs/01_designs/02_system_design/): the building blocks and how they work together
3. [AI Design](docs/01_designs/03_ai_design/): the two AI flows, with their guardrails, evals and retry limits
4. [AI Operations](docs/01_designs/04_ai_operations/): models, cost, OpenTelemetry tracing, releases and monitoring
5. [Data Design](docs/01_designs/05_data_design/): the database, how rules are stored and changed, jobs and the audit log

## What this demo leaves out

The design describes the full product. To ship in three days, the demo leaves these out on purpose:

- Login, roles and permissions. All screens are open.
- Customer disputes.
- Encrypting stored documents. Only synthetic documents are stored.
- A fallback model, dashboards and alerts.
- Anything that needs real customers or real KYC providers.

## Ground rules

- **Synthetic data only.** Every customer is invented and every document is marked *SPECIMEN – SYNTHETIC TEST DATA*. No real people, no real IDs.
- **It's a demo, not a compliance tool,** and not legal or compliance advice.
- **Evidence or nothing.** If a claim can't be traced to a quote in a document, it doesn't ship.

## Contributing

The rules for working in this repository, for people and AI coding agents alike, are in [AGENTS.md](AGENTS.md).

## Follow the build

Built in public, one short video per step, at **@gaja.builds** on Instagram and YouTube.

Casefile is Agent 01 in a series. The idea came from leads found by [Kinfolk](https://github.com/gajabuilds/kinfolk), my networking agent.

## License

MIT — see [LICENSE](LICENSE).
