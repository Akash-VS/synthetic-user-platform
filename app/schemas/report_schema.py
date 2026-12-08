
from pydantic import BaseModel, Field
from typing import Any


class ReportGenerationRequest(BaseModel):
    simulation_result: dict[str, Any]


class ReportGenerationResponse(BaseModel):
    report_id: int
    simulation_id: str
    product_name: str
    report_json_url: str
    report_pdf_url: str
    message: str


class ReportSummary(BaseModel):
    report_id: int
    simulation_id: str
    product_name: str
    average_satisfaction: float | None = None
    total_users: int
    created_at: str | None = None
