"""What a KYC pipeline is. Shared by every layer: the API shows it, the store saves it."""

from typing import Literal

# Where a pipeline stands for the admin:
# pending: the AI is working, wait.
# researched: the pages are found; the admin reviews them, then drafts or researches again.
# drafted: the rules are drafted; the admin reviews them, then approves.
# approved: live; customer checks use it.
# failed: a run stopped; the admin fixes it and retries.
PipelineStatus = Literal["pending", "researched", "drafted", "approved", "failed"]

