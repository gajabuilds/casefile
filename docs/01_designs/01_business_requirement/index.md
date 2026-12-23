# Business Requirements

## In One Breath
Every regulated business has to check who its customers are before they can invest, borrow or open an account. Today a person does that by hand: reading passports, bank statements and salary letters, and chasing missing pages by email. Customers wait for days.

**Casefile** is an AI agent that does the reading, not the deciding. A business describes its KYC process once. Casefile turns that into a checklist, guides each customer through it, catches problems while the customer can still fix them, and hands the reviewer a case file where every finding points to the exact page and quote it came from.

**A person approves every case. Casefile never does.**

## Who Is Involved

| | Role | What they want |
|---|---|---|
| **Admin** | The compliance reviewer | Set up the process once, then review cases fast, with proof they can trust |
| **Casefile AI** | The assistant | Read every document, check it against the rules, and show its evidence |
| **Customer** | The person onboarding | Know what to send, fix mistakes on the spot, and be heard if something is wrong |

## How It Works

![Casefile business flow: Setup, Run, Feedback](diagram.png)

The flow has three phases. **Setup** happens once per KYC process. **Run** happens for every customer. **Feedback** is how the admin makes the next case better than the last.

### 1. Setup: Teach Casefile The Process

| Step | What happens |
|---|---|
| **Onboard** | The admin describes the process: country, customer type, product and a short brief. |
| **Documents** | The admin chooses the documents to accept: which are required, in what format, and to what quality. |
| **Draft** | Casefile researches the rules and drafts a pipeline: the steps, the checks, the customer guidance, the regulation behind each check with its source, the common failures to catch, and the cases that always need a closer look. |
| **Approve** | The admin reviews the draft and publishes it. **Nothing goes live without this approval.** |

The admin brings judgement; Casefile brings the legwork. Turning a regulation into a checklist takes days by hand. Here, the admin edits a draft instead of starting from a blank page.

### 2. Run: Every Customer, Every Case

| Step | What happens |
|---|---|
| **Guide** | The customer sees exactly what to upload and how. |
| **Upload** | The customer sends their documents, as PDFs or photos. |
| **Check** | Casefile reads each document, extracts the facts, verifies every fact against its source page, and compares documents with each other. |
| **Issues?** | If something is wrong that the customer can fix, they hear about it now, not days later. |
| **Fix** | Clear, specific errors such as *"Your proof of address is older than 3 months"*. The customer fixes it and uploads again. |
| **Case File** | When the documents pass, Casefile builds the case file: every finding with the document, page and exact quote behind it. |
| **Review** | The admin reads the case file and **approves or rejects**. An override needs a reason. |
| **Dispute** | If the customer thinks a result is wrong, they can raise a dispute with a reason, and it goes straight to the admin. |

### 3. Feedback: The Admin Improves The Rules

| Step | What happens |
|---|---|
| **Record** | Every decision is saved with the admin's reason, including overrides. |
| **Spot Patterns** | The admin looks back over past decisions and sees where the rules keep getting it wrong. |
| **Update Rules** | The admin sets up a new pipeline with the changed rule. It goes through **Approve** like the first, and the old pipeline is kept. |

Feedback is manual. Casefile never changes its own rules.

## One Case, Start To Finish

*A made-up example. Every name and document in this project is synthetic.*

1. **Asha** signs up on an investing app. The **Guide** asks for a passport, a proof of address, three months of bank statements and a salary letter.
2. She uploads all four. **Check** finds that her electricity bill is five months old, so **Fix** asks for a newer one. She uploads it in two minutes, not two days.
3. The documents now pass. The **Case File** shows one finding for the reviewer: the salary letter says ₹1,20,000 a month, but the statements show credits of about ₹95,000. Each number links to its page and exact line.
4. The reviewer reads the evidence, sees that the salary letter is quoted before tax, and **approves** with a one-line note.
5. **Record** saves that note. After seeing the same mismatch a few times, the admin **updates the rules** to compare after-tax salary, and approves them as a new pipeline.

## Our Promises

| Promise | What it means |
|---|---|
| **A Person Approves Every Case** | Casefile drafts and flags. A human makes every decision, on every case and every rule change. |
| **Every Finding Cites Page And Quote** | No evidence, no finding. If a fact can't be traced to a line in a document, it doesn't appear. |
| **Customers See Fix-It Errors Only** | Customers get clear, fixable errors. Deeper findings stay with the reviewer. |
| **Synthetic Data Only** | This project never touches real people. Every document is marked *SPECIMEN – SYNTHETIC TEST DATA*. |

## What Casefile Is Not

- **Not a decision-maker.** It can't approve or reject anyone, and there is no setting for it to do so.
- **Not a compliance product or legal advice.** It is an open demo of how AI can do careful, checkable work.
- **Not a black box.** Every finding, decision and rule change is logged and can be explained.

---

**Next:** [System Design](../02_system_design/), which covers how each step above is built.
