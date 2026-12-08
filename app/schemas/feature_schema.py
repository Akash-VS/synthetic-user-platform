
from typing import Any
from pydantic import BaseModel, Field
from pydantic import HttpUrl
from app.schemas.website_schema import WebsiteInspectionResponse


class FeatureIdentificationRequest(BaseModel):
    website_url: str
    page_title: str

    pages: list[str] = Field(default_factory=list)
    headings: list[dict[str, Any]] = Field(default_factory=list)
    buttons: list[dict[str, Any]] = Field(default_factory=list)
    links: list[dict[str, Any]] = Field(default_factory=list)
    forms: list[dict[str, Any]] = Field(default_factory=list)
    input_fields: list[dict[str, Any]] = Field(default_factory=list)


class IdentifiedFeature(BaseModel):
    feature_id: str
    feature_name: str
    description: str
    category: str

    page_url: str
    evidence: list[str] = Field(default_factory=list)
    suggested_tasks: list[str] = Field(default_factory=list)

    confidence: str
    limitations: list[str] = Field(default_factory=list)


class FeatureIdentificationResponse(BaseModel):
    website_url: str
    website_name: str

    total_features_identified: int
    features: list[IdentifiedFeature] = Field(default_factory=list)

    overall_observations: list[str] = Field(default_factory=list)
    

class WebsiteAnalysisRequest(BaseModel):
    website_url: HttpUrl



class WebsiteAnalysisResponse(BaseModel):
    website_url: str
    website_name: str

    total_pages_discovered: int
    pages: list[str] = Field(default_factory=list)

    total_features_identified: int
    features: list[IdentifiedFeature] = Field(default_factory=list)

    overall_observations: list[str] = Field(default_factory=list)
    
    analysis_id: int
    website_url: str
    website_name: str
    total_pages_discovered: int
    pages: list[str] = Field(default_factory=list)
    total_features_identified: int
    features: list[IdentifiedFeature] = Field(default_factory=list)
    overall_observations: list[str] = Field(default_factory=list)

from pydantic import BaseModel, Field, HttpUrl


class WebsiteSimulationRequest(BaseModel):
    analysis_id: int = Field(ge=1)

    selected_feature_ids: list[str] = Field(
        min_length=1,
        max_length=20
    )

    persona_ids: list[int] = Field(
        min_length=1,
        max_length=50
    )

    task: str = Field(
        min_length=5,
        max_length=1000
    )