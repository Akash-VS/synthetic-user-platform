import logging

from fastapi import APIRouter, HTTPException

from app.schemas.feature_schema import WebsiteSimulationRequest
from app.schemas.simulation_schema import SimulationResponse

from app.database.website_analysis_repository import (
    get_website_analysis,
)

from app.services.website_simulation_service import (
    run_website_simulation,
)

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/websites",
    tags=["Website Simulation"],
)


@router.post(
    "/simulate",
    response_model=SimulationResponse,
)
def simulate_website(request: WebsiteSimulationRequest):
    """Run a multi-persona simulation on selected website features."""

    # 1. Retrieve saved website analysis.
    analysis_data = get_website_analysis(request.analysis_id)

    if analysis_data is None:
        raise HTTPException(
            status_code=404,
            detail="Website analysis not found.",
        )

    try:
        # 2. Run the existing simulation engine.
        result = run_website_simulation(
            request=request,
            analysis_data=analysis_data,
        )

        return result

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

    except Exception:
        logger.exception("Website simulation failed.")

        raise HTTPException(
            status_code=500,
            detail="Website simulation failed. Check backend logs.",
        )