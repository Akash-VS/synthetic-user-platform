
from pathlib import Path

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import FileResponse, JSONResponse

from app.schemas.report_schema import ReportGenerationRequest
from app.database.report_repository import get_report, list_reports
from app.services.report_service import generate_research_report


router = APIRouter(
    prefix="/api/reports",
    tags=["Research Reports"]
)


@router.post("/generate")
def generate_report(request: ReportGenerationRequest):
    try:
        return generate_research_report(request.simulation_result)

    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))

    except Exception:
        import logging
        logging.exception("Report generation failed.")

        raise HTTPException(
            status_code=500,
            detail="Report generation failed. Check backend logs."
        )


@router.get("/")
def get_all_reports(
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0)
):
    return list_reports(limit=limit, offset=offset)


@router.get("/{report_id}/json")
def download_report_json(report_id: int):
    report = get_report(report_id)

    if report is None:
        raise HTTPException(404, detail="Report not found.")

    return JSONResponse(content=__import__("json").loads(
        report["report_json"]
    ))


@router.get("/{report_id}/pdf")
def download_report_pdf(report_id: int):
    report = get_report(report_id)

    if report is None:
        raise HTTPException(404, detail="Report not found.")

    pdf_path = Path(report["pdf_path"]).resolve()

    # Only serve files from the configured report directory.
    report_dir = Path("generated_reports").resolve()

    if not pdf_path.is_relative_to(report_dir):
        raise HTTPException(400, detail="Invalid report path.")

    if not pdf_path.exists():
        raise HTTPException(404, detail="PDF file not found.")

    return FileResponse(
        path=pdf_path,
        media_type="application/pdf",
        filename=f"research_report_{report_id}.pdf"
    )
