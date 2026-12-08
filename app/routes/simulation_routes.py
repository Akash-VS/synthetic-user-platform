
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.schemas.simulation_schema import (
    ProductInput,
    SimulatedUserResult,
)


from app.schemas.simulation_schema import (
    SimulationRequest,
    SimulationResponse,
)

from app.services.simulation_engine import (
    run_multi_user_simulation,
)

from app.services.simulation_engine import (
    run_single_user_simulation,
)

import logging

logger = logging.getLogger(__name__)


router = APIRouter(
    prefix="/api/simulations",
    tags=["Milestone 3 - Product Simulation"],
)


class SingleUserSimulationRequest(BaseModel):
    persona_id: int = Field(ge=1)
    product: ProductInput

    task: str = Field(
        default="Explore the product and evaluate its features.",
        min_length=5,
        max_length=1000,
    )


@router.post(
    "/single-user",
    response_model=SimulatedUserResult,
)
def simulate_single_user_route(
    request: SingleUserSimulationRequest,
):
    """
    Simulate one synthetic persona testing a product.
    """

    try:
        result = run_single_user_simulation(
            persona_id=request.persona_id,
            product=request.product,
            task=request.task,
        )

        return result

    except ValueError as exc:
        raise HTTPException(
            status_code=404,
            detail=str(exc),
        )

    except RuntimeError as exc:
        raise HTTPException(
            status_code=502,
            detail=str(exc),
        )

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="An unexpected error occurred during simulation.",
        )
        
        


@router.post(
    "/multi-user",
    response_model=SimulationResponse,
)
def simulate_multiple_users(
    request: SimulationRequest,
):
    """
    Run a product testing experiment with multiple personas.
    """

    try:
        return run_multi_user_simulation(
            persona_ids=request.persona_ids,
            product=request.product,
            task=request.task,
        )

    except ValueError as exc:
        message = str(exc)

        status_code = (
            404 if "not found" in message.lower()
            else 400
        )

        raise HTTPException(
            status_code=status_code,
            detail=message,
        ) from exc

    except RuntimeError as exc:
        raise HTTPException(
            status_code=502,
            detail=str(exc),
        ) from exc

    except Exception as exc:
        logger.exception("Multi-user simulation failed")
        raise HTTPException(
            status_code=500,
            detail=f"Multi-user simulation failed: {str(exc)}"
        ) from exc

