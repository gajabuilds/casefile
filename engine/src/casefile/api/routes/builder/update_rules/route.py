"""PATCH /api/v1/pipelines/{pipeline_id}/rules: the admin edits a pipeline's drafted rules."""

from http import HTTPStatus

from fastapi import APIRouter

from casefile.api.routes.builder.update_rules.models import (
    UpdateRulesRequest,
    UpdateRulesResponse,
)
from casefile.builder import main as builder

router = APIRouter(prefix="/api/v1", tags=["builder"])


@router.patch(
    "/pipelines/{pipeline_id}/rules",
    status_code=HTTPStatus.OK,
    summary="Edit a pipeline's drafted rules",
    description=(
        "While a pipeline's status is draft, the admin removes rules, changes a rule's number, "
        "and says which customers upload each document. A rule left out is removed: its "
        "requirement moves to unchecked, for a person to check, and a document no rule reads "
        "any more is dropped. A rule keeps its own check and quote. When its number changes, "
        "its description says the new one. Writing a new rule isn't possible yet. Answers with "
        "the rules as saved."
    ),
    responses={
        HTTPStatus.NOT_FOUND.value: {"description": "No pipeline has this id"},
        HTTPStatus.CONFLICT.value: {
            "description": "The pipeline's rules aren't waiting for approval, or are approved"
        },
        HTTPStatus.UNPROCESSABLE_ENTITY.value: {
            "description": (
                "A field is missing or invalid, no rule is kept, a rule or document isn't in the "
                "draft or is listed twice, or a number doesn't fit its check"
            )
        },
    },
)
async def update_rules(pipeline_id: str, request: UpdateRulesRequest) -> UpdateRulesResponse:
    """Hand the admin's edits to the builder, and return the rules as saved."""
    rule_set = await builder.update_rules(pipeline_id, request)
    return UpdateRulesResponse.model_validate(rule_set.model_dump())
