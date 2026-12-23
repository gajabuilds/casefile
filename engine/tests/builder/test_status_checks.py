"""Tests for what each of the admin's actions needs of where the pipeline stands."""

from datetime import UTC, datetime

import pytest

from casefile.builder.status_checks import (
    ensure_can_research_again,
    requirements_waiting_for_rules,
    research_waiting_for_review,
    rules_waiting_for_approval,
)
from casefile.errors import ConflictError
from casefile.pipeline import Pipeline, PipelineStatus
from tests.factories import make_research, make_rule_set


def make_pipeline(status: PipelineStatus) -> Pipeline:
    """A pipeline at this status, with research and rules, so only its status can refuse."""
    return Pipeline(
        pipeline_id="pip_specimen",
        country="SA",
        customer="individual",
        product="investment account",
        instruction="Onboard Saudi investors with identity checks.",
        created_at=datetime(2026, 12, 20, tzinfo=UTC),
        status=status,
        error_code=None,
        research=make_research(),
        rule_set=make_rule_set(),
        approved_at=None,
    )


@pytest.mark.parametrize("status", ["sources_ready", "requirements_ready", "draft", "failed"])
def test_a_pipeline_waiting_on_the_admin_can_be_researched_again(status: PipelineStatus) -> None:
    ensure_can_research_again(make_pipeline(status))


@pytest.mark.parametrize("status", ["researching", "saving_pages", "extracting", "drafting"])
def test_a_pipeline_at_work_cannot_be_researched_again(status: PipelineStatus) -> None:
    with pytest.raises(ConflictError, match="still runs"):
        ensure_can_research_again(make_pipeline(status))


def test_an_approved_pipeline_cannot_be_researched_again() -> None:
    with pytest.raises(ConflictError, match="approved"):
        ensure_can_research_again(make_pipeline("approved"))


def test_gives_what_the_action_works_on_when_the_pipeline_waits_for_it() -> None:
    assert research_waiting_for_review(make_pipeline("sources_ready")) == make_research()
    assert requirements_waiting_for_rules(make_pipeline("requirements_ready")) == make_research()
    assert rules_waiting_for_approval(make_pipeline("draft")) == make_rule_set()


def test_refuses_each_action_once_the_pipeline_is_approved() -> None:
    approved = make_pipeline("approved")

    with pytest.raises(ConflictError):
        research_waiting_for_review(approved)
    with pytest.raises(ConflictError):
        requirements_waiting_for_rules(approved)
    with pytest.raises(ConflictError):
        rules_waiting_for_approval(approved)
