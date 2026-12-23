"""What each of the admin's actions needs of where the pipeline stands.

Each check returns what the action works on, or raises ConflictError when the pipeline isn't
there, such as rules edited after they were approved.
"""

from casefile.errors import ConflictError
from casefile.pipeline import RUNNING_STATUSES, Pipeline, Research, RuleSet


def ensure_can_research_again(pipeline: Pipeline) -> None:
    """Raise ConflictError while the pipeline's work runs, or once the admin approved it."""
    is_running = pipeline.status in RUNNING_STATUSES
    if is_running:
        message = f"pipeline {pipeline.pipeline_id}: its {pipeline.status} still runs"
        raise ConflictError(message)

    is_approved = pipeline.status == "approved"
    if is_approved:
        message = f"pipeline {pipeline.pipeline_id}: it is approved, so it can't change"
        raise ConflictError(message)


def research_waiting_for_review(pipeline: Pipeline) -> Research:
    """The pipeline's research, or ConflictError unless its sources wait for the admin's review."""
    is_waiting_for_review = pipeline.status == "sources_ready"

    if is_waiting_for_review and pipeline.research is not None:
        return pipeline.research

    message = f"pipeline {pipeline.pipeline_id}: its sources aren't waiting for review"
    raise ConflictError(message)


def requirements_waiting_for_rules(pipeline: Pipeline) -> Research:
    """The pipeline's research, or ConflictError unless its requirements wait for their rules."""
    is_waiting_for_rules = pipeline.status == "requirements_ready"

    if is_waiting_for_rules and pipeline.research is not None:
        return pipeline.research

    message = f"pipeline {pipeline.pipeline_id}: its requirements aren't waiting for rules"
    raise ConflictError(message)


def rules_waiting_for_approval(pipeline: Pipeline) -> RuleSet:
    """The pipeline's drafted rules, or ConflictError unless they wait for the admin's approval."""
    is_waiting_for_approval = pipeline.status == "draft"

    if is_waiting_for_approval and pipeline.rule_set is not None:
        return pipeline.rule_set

    message = f"pipeline {pipeline.pipeline_id}: its rules aren't waiting for approval"
    raise ConflictError(message)
