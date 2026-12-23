"""POST /api/v1/pipelines/{pipeline_id}/rules: the admin asks for the rules again."""

from http import HTTPStatus

from fastapi import APIRouter, BackgroundTasks

from casefile.api.routes.builder.start_drafting.models import StartDraftingResponse
from casefile.builder import main as builder

router = APIRouter(prefix="/api/v1", tags=["builder"])


@router.post(
    "/pipelines/{pipeline_id}/rules",
    status_code=HTTPStatus.ACCEPTED,
    summary="Draft a pipeline's rules",
    description=(
        "Drafting starts by itself once the requirements are listed. This drafts the rules "
        "again when it stopped, without reading the pages again: the pipeline's status must be "
        "requirements_ready. It becomes drafting, and the rules are drafted in "
        "the background: fetch the pipeline until its status changes. Each rule is one of the "
        "checks the engine knows, on a fact of a document the customer uploads, and quotes the "
        "requirement it checks. Then the status becomes draft, and ruleSet holds the documents, "
        "the rules, and each requirement no check can test, with why. If drafting doesn't "
        "finish, the status goes back to requirements_ready, with errorCode saying why."
    ),
    responses={
        HTTPStatus.NOT_FOUND.value: {"description": "No pipeline has this id"},
        HTTPStatus.CONFLICT.value: {
            "description": "The pipeline's requirements aren't waiting for rules"
        },
    },
)
async def start_drafting(
    pipeline_id: str, background_tasks: BackgroundTasks
) -> StartDraftingResponse:
    """Ask the builder to draft the rules again, and return the pipeline drafting them."""
    pipeline = await builder.start_drafting(pipeline_id, background_tasks)
    return StartDraftingResponse.from_pipeline(pipeline)
