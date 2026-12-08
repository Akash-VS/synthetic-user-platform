
import logging

from fastapi import APIRouter, HTTPException

from app.schemas.website_schema import (
    WebsiteInspectionRequest,
    WebsiteInspectionResponse
)

from app.services.website_inspector import inspect_website


logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/websites",
    tags=["Website Inspection"]
)


@router.post(
    "/inspect",
    response_model=WebsiteInspectionResponse
)
def inspect_website_route(
    request: WebsiteInspectionRequest
):

    try:
        result = inspect_website(
            str(request.website_url)
        )

        return result

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception:
        logger.exception("Website inspection failed")

        raise HTTPException(
            status_code=500,
            detail="Website inspection failed. Check backend terminal logs."
        )
