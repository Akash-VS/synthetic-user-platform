from app.schemas.feature_schema import (
    WebsiteSimulationRequest,
    FeatureIdentificationRequest,
)
from app.schemas.simulation_schema import (
    ProductInput,
    ProductFeature,
)
from app.database.repository import get_persona
from app.services.simulation_engine import run_multi_user_simulation
from app.services.feature_identification_service import (
    identify_website_features,
)


def run_website_simulation(
    request: WebsiteSimulationRequest,
    analysis_data: dict,
):
    """
    Validate website features and personas,
    then run the existing multi-user simulation.
    """

    # 1. Validate selected feature IDs.
    available_features = {
        feature["feature_id"]: feature
        for feature in analysis_data.get("features", [])
    }

    if len(request.selected_feature_ids) != len(
        set(request.selected_feature_ids)
    ):
        raise ValueError("Duplicate feature IDs are not allowed.")

    selected_features = []

    for feature_id in request.selected_feature_ids:
        feature = available_features.get(feature_id)

        if feature is None:
            raise ValueError(
                f"Selected feature {feature_id} was not found."
            )

        selected_features.append(feature)

    # 2. Validate personas.
    if len(request.persona_ids) != len(set(request.persona_ids)):
        raise ValueError("Duplicate persona IDs are not allowed.")

    for persona_id in request.persona_ids:
        persona = get_persona(persona_id)

        if persona is None:
            raise ValueError(f"Persona {persona_id} not found.")

        if persona.get("persona_status") != "active":
            raise ValueError(
                f"Persona {persona_id} is not active."
            )

    # 3. Convert selected website features into ProductInput.
    product = ProductInput(
        product_name=analysis_data["website_name"],
        product_description=(
            f"Website usability evaluation for "
            f"{analysis_data['website_url']}"
        ),
        features=[
            ProductFeature(
                name=feature["feature_name"],
                description=feature["description"],
            )
            for feature in selected_features
        ],
    )

    # 4. Run existing Milestone 3 simulation engine.
    return run_multi_user_simulation(
        persona_ids=request.persona_ids,
        product=product,
        task=request.task,
    )