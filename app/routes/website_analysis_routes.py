import logging

from fastapi import APIRouter, HTTPException

from app.database.website_analysis_repository import (
    save_website_analysis,
)

from app.schemas.feature_schema import (
    WebsiteAnalysisRequest,
    WebsiteAnalysisResponse,
    FeatureIdentificationRequest,
)

from app.services.website_inspector import inspect_website

from app.services.feature_identification_service import (
    identify_website_features,
)

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/websites",
    tags=["Automatic Website Analysis"],
)


@router.post(
    "/analyze",
    response_model=WebsiteAnalysisResponse,
)
def analyze_website(request: WebsiteAnalysisRequest):

    website_url = str(request.website_url)

    # Step 1: Inspect website using Playwright.
    try:
        inspection_data = inspect_website(website_url)

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error),
        )

    except Exception:
        logger.exception("Website inspection failed.")

        raise HTTPException(
            status_code=500,
            detail="Website inspection failed.",
        )

    # Step 2: Identify website features using Gemini.
    try:
        feature_request = FeatureIdentificationRequest(
            **inspection_data
        )

        identification_result = identify_website_features(
            feature_request
        )

    except Exception:
        logger.exception("Gemini feature identification failed.")

        raise HTTPException(
            status_code=502,
            detail="Website was inspected, but feature identification failed.",
        )

    # Step 3: Prepare compact analysis data.
    analysis_data = {
        "website_url": inspection_data["website_url"],
        "website_name": identification_result.website_name,
        "total_pages_discovered": len(
            inspection_data.get("pages", [])
        ),
        "pages": inspection_data.get("pages", [])[:5],
        "total_features_identified": (
            identification_result.total_features_identified
        ),
        "features": [
            feature.model_dump()
            for feature in identification_result.features
        ],
        "overall_observations": (
            identification_result.overall_observations[:4]
        ),
    }

    # Step 4: Save analysis in SQLite.
    try:
        analysis_id = save_website_analysis(analysis_data)

    except Exception:
        logger.exception("Failed to save website analysis.")

        raise HTTPException(
            status_code=500,
            detail="Website analysis succeeded, but saving failed.",
        )

    # Step 5: Return saved analysis ID and results.
    return WebsiteAnalysisResponse(
        analysis_id=analysis_id,
        **analysis_data,
    )