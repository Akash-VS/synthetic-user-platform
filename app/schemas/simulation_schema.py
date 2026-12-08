
from pydantic import BaseModel, Field
from typing import Optional


# Represents one feature of a product
class ProductFeature(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    description: str = Field(default="", max_length=1000)


# Contains the product details to be tested
class ProductInput(BaseModel):
    product_name: str = Field(min_length=2, max_length=150)
    product_description: str = Field(default="", max_length=2000)
    features: list[ProductFeature] = Field(min_length=1, max_length=30)


# Represents one step in a user's journey
class JourneyStep(BaseModel):
    step_number: int = Field(ge=1)
    action: str
    decision: str
    reason: str
    difficulty: str = "none"


# Stores the evaluation of an individual feature
class FeatureEvaluation(BaseModel):
    feature_name: str
    rating: int = Field(ge=1, le=5)
    experience: str
    problem: str = ""
    suggestion: str = ""


# Stores one synthetic user's complete simulation result
class SimulatedUserResult(BaseModel):
    persona_id: int
    persona_name: str = "Synthetic User"

    feature_evaluations: list[FeatureEvaluation]
    journey: list[JourneyStep]

    overall_satisfaction: int = Field(ge=1, le=5)
    purchase_decision: str
    feedback: str

    main_problems: list[str] = Field(default_factory=list)
    suggestions: list[str] = Field(default_factory=list)


# Request received when starting a simulation
class SimulationRequest(BaseModel):
    product: ProductInput
    persona_ids: list[int] = Field(min_length=1, max_length=50)
    task: str = Field(
        default="Explore the product and evaluate its features.",
        min_length=5,
        max_length=1000
    )


# Complete response returned after a simulation

class SimulationResponse(BaseModel):
    simulation_id: str
    product_name: str
    total_users: int
    average_satisfaction: float
    results: list[SimulatedUserResult]
    common_problems: list[str]
    common_suggestions: list[str]
    feedback_analysis: dict = Field(default_factory=dict)
    summary: str

