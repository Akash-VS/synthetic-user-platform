
import logging

from fastapi import APIRouter, HTTPException

from app.schemas.feature_schema import (
    FeatureIdentificationRequest,
    FeatureIdentificationResponse
)

from app.services.feature_identification_service import (
    identify_website_features
)

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/websites",
    tags=["Website Feature Identification"]
)


@router.post(
    "/identify-features",
    response_model=FeatureIdentificationResponse
)
def identify_features_route(
    request: FeatureIdentificationRequest
):
    try:
        result = identify_website_features(request)
        return result

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception:
        logger.exception("Feature identification API failed.")

        raise HTTPException(
            status_code=500,
            detail="Feature identification failed. Check backend terminal logs."
        )
