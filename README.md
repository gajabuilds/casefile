<p align="center"><img src="assets/logo.svg" alt="Casefile" width="560"></p>

# Casefile

Casefile is an AI agent that reviews a customer's onboarding documents for a compliance team. It flags what is missing, expired or contradictory, shows the exact evidence for each flag, and writes a one-page case summary. A person makes every decision.

**Status: day 0.** No code yet, only the problem and the plan. The build happens in public, one step a day.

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

One onboarding case goes in: the form answers and 3 to 6 documents. Out comes, for the reviewer:

- **Flags:** each missing, expired or contradictory item, with the document and the exact quote behind it.
- **A case summary:** one page, every sentence citing its document.
- **A customer request:** a draft message asking for exactly what's missing.
- **Cost:** what each case cost to review, with every model call logged.

The reviewer reads the flags, marks each one right or wrong, and decides. Those marks become the evals.

## Ground rules

- **Synthetic data only.** Every customer is invented and every document is marked *SPECIMEN – SYNTHETIC TEST DATA*. No real people, no real IDs.
- **It's a demo, not a compliance tool,** and not legal or compliance advice.
- **Evidence or nothing.** If a claim can't be traced to a quote in a document, it doesn't ship.

## Follow the build

Built in public, one short video per step on Instagram at **@gaja.builds**. Tomorrow: the design.

Casefile is Agent 01 in a series. The idea came from leads found by [Kinfolk](https://github.com/gaju91/kinfolk), my networking agent.
