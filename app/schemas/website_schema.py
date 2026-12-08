
from typing import Any
from pydantic import BaseModel, HttpUrl, Field


class WebsiteInspectionRequest(BaseModel):
    website_url: HttpUrl


class WebsiteInspectionResponse(BaseModel):
    website_url: str
    page_title: str

    pages: list[str] = Field(default_factory=list)

    headings: list[dict[str, Any]] = Field(default_factory=list)

    buttons: list[dict[str, Any]] = Field(default_factory=list)

    links: list[dict[str, Any]] = Field(default_factory=list)

    forms: list[dict[str, Any]] = Field(default_factory=list)

    input_fields: list[dict[str, Any]] = Field(default_factory=list)
