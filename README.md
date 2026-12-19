<p align="center"><img src="assets/logo.svg" alt="Casefile" width="560"></p>

# Casefile

Casefile is an AI agent that checks a customer's KYC documents for a compliance team. A business describes its KYC process once; Casefile turns it into a checklist, guides each customer, catches fixable mistakes on the spot, and hands the reviewer a case file where every finding cites its page and quote. A person makes every decision.

**Status: day 2, design.** No code yet. The build happens in public, one step a day.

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
- **Review.** The reviewer gets a case file: each finding with its document, page and exact quote. They approve or reject, with a reason. Customers can dispute a result.
- **Feedback, by hand.** Every decision is saved with its reason. The admin uses them to update the rules as a new version. Casefile never changes its own rules.

Every model call and its cost is logged.

## Design

1. [Business Requirements](docs/01_designs/01_business_requirement/): who it's for and how it works
2. [System Design](docs/01_designs/02_system_design/): the building blocks and how they work together
3. [AI Design](docs/01_designs/03_ai_design/): the two AI flows, with their guardrails, evals and retry limits
4. [AI Operations](docs/01_designs/04_ai_operations/): models, cost, OpenTelemetry tracing, releases and monitoring

## Ground rules

- **Synthetic data only.** Every customer is invented and every document is marked *SPECIMEN – SYNTHETIC TEST DATA*. No real people, no real IDs.
- **It's a demo, not a compliance tool,** and not legal or compliance advice.
- **Evidence or nothing.** If a claim can't be traced to a quote in a document, it doesn't ship.

## Follow the build

Built in public, one short video per step on Instagram at **@gaja.builds**.

Casefile is Agent 01 in a series. The idea came from leads found by [Kinfolk](https://github.com/gaju91/kinfolk), my networking agent.
