
import logging

from fastapi import APIRouter, HTTPException

from app.schemas.evaluation_schema import (
    PersonaEvaluationRequest,
    PersonaEvaluationResponse
)

from app.services.evaluation_service import (
    evaluate_persona_consistency
)


logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/evaluations",
    tags=["Performance and Realism Evaluation"]
)


@router.post(
    "/persona-consistency",
    response_model=PersonaEvaluationResponse
)
def evaluate_persona(request: PersonaEvaluationRequest):
    try:
        return evaluate_persona_consistency(request)

    except Exception as error:
        logger.exception("Persona evaluation failed.")

        raise HTTPException(
            status_code=500,
            detail="Persona evaluation failed."
        ) from error
