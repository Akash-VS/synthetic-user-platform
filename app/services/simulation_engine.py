
import os
import json

from dotenv import load_dotenv
from google import genai

from app.services.llm_provider import generate_ai_response

from app.schemas.simulation_schema import SimulationResponse

from app.services.feedback_analysis import analyze_feedback

from app.database.repository import get_persona
from app.database.module2_repository import get_profile

from app.schemas.simulation_schema import (
    ProductInput,
    SimulatedUserResult,
)

load_dotenv()


def get_gemini_client():
    """
    Initialize Gemini using the same configuration
    pattern as persona_generator.py.
    """

    keys = [
        key.strip()
        for key in os.getenv("GEMINI_API_KEYS", "").split(",")
        if key.strip()
    ]

    if not keys:
        raise ValueError("Configure GEMINI_API_KEYS in .env")

    model = os.getenv("GEMINI_MODEL")

    if not model:
        raise ValueError("Configure GEMINI_MODEL in .env")

    # Use the first configured key.
    client = genai.Client(api_key=keys[0])

    return client, model


def get_persona_context(persona_id: int):
    """
    Retrieve persona information and psychological profile.
    """

    persona = get_persona(persona_id)

    if persona is None:
        raise ValueError(f"Persona {persona_id} not found")

    psychological_profile = get_profile(persona_id)

    return {
        "persona": persona,
        "psychological_profile": psychological_profile or {},
    }


def simulate_single_user(
    persona_id: int,
    product: ProductInput,
    task: str,
):
    """
    Simulate one synthetic persona testing a product.
    """

    context = get_persona_context(persona_id)

    persona = context["persona"]
    psychological_profile = context["psychological_profile"]

    prompt = f"""
You are an AI-powered synthetic user research simulator.

Simulate how the following synthetic persona would
interact with and evaluate a product.

PERSONA DETAILS:
{json.dumps(persona, ensure_ascii=False, default=str)}

PSYCHOLOGICAL PROFILE:
{json.dumps(psychological_profile, ensure_ascii=False, default=str)}

PRODUCT DETAILS:
{product.model_dump_json()}

USER TASK:
{task}

INSTRUCTIONS:

1. Follow the persona's goals, preferences, experience,
   and psychological characteristics.

2. Use the decision_style to influence how the persona
   makes decisions.

3. Evaluate every supplied product feature.

4. Give each feature a rating from 1 to 5.

5. Explain the experience with each feature.

6. Identify usability problems and suggest improvements.

7. Simulate a realistic user journey with at least
   three steps.

8. Explain the decision and reason at every journey step.

9. Decide whether the persona would purchase or continue
   using the product.

10. Keep all responses consistent with the persona.

11. This is simulated feedback. Never claim that it came
    from a real human participant.

Return ONLY valid JSON using this structure:

{{
    "persona_id": {persona_id},
    "persona_name": "Persona name",
    "feature_evaluations": [
        {{
            "feature_name": "Feature name",
            "rating": 4,
            "experience": "User experience",
            "problem": "",
            "suggestion": ""
        }}
    ],
    "journey": [
        {{
            "step_number": 1,
            "action": "User action",
            "decision": "Decision made",
            "reason": "Reason for decision",
            "difficulty": "low"
        }}
    ],
    "overall_satisfaction": 4,
    "purchase_decision": "Would purchase",
    "feedback": "Overall user feedback",
    "main_problems": [],
    "suggestions": []
}}

IMPORTANT:
- Ratings must be integers between 1 and 5.
- Include every supplied product feature exactly once.
- Difficulty must be none, low, medium or high.
- Return at least three journey steps.
- Do not invent real participant experiences.
"""

    response_text = generate_ai_response(
        prompt,
        task="user_simulation",
        json_mode=True,
    )

    if not response_text:
        raise RuntimeError("AI returned an empty simulation response")

    try:
        data = json.loads(response_text)

        # Ensure the result belongs to the requested persona.
        data["persona_id"] = persona_id

        result = SimulatedUserResult.model_validate(data)

        expected_features = {
            feature.name.casefold()
            for feature in product.features
        }

        evaluated_features = {
            feature.feature_name.casefold()
            for feature in result.feature_evaluations
        }

        if expected_features != evaluated_features:
            raise ValueError(
                "Simulation must evaluate every supplied "
                "product feature exactly once."
            )

        if len(result.journey) < 3:
            raise ValueError(
                "Simulation must contain at least three journey steps."
            )

        return result

    except Exception as exc:
        raise RuntimeError(
            f"Invalid simulation response: {exc}"
        ) from exc


def run_single_user_simulation(
    persona_id: int,
    product: ProductInput,
    task: str,
):
    """
    Execute the complete single-user simulation.
    """

    return simulate_single_user(
        persona_id=persona_id,
        product=product,
        task=task,
    )
    


from app.database.simulation_repository import (
    save_experiment,
    save_simulation_result,
    update_experiment_summary,
)



def run_multi_user_simulation(
    persona_ids: list[int],
    product: ProductInput,
    task: str,
):
    """
    Run a multi-persona experiment and analyze the feedback.
    """

    if not persona_ids:
        raise ValueError("At least one persona is required.")

    if len(persona_ids) > 50:
        raise ValueError("Maximum 50 personas allowed.")

    if len(persona_ids) != len(set(persona_ids)):
        raise ValueError("Duplicate persona IDs are not allowed.")

    # Check all personas before starting the experiment.
    for persona_id in persona_ids:
        if get_persona(persona_id) is None:
            raise ValueError(f"Persona {persona_id} not found.")

    # Create experiment in SQLite.
    simulation_id = save_experiment(
        product_name=product.product_name,
        product_description=product.product_description,
        task=task,
    )

    results = []

    # Run individual simulations.
    for persona_id in persona_ids:

        result = run_single_user_simulation(
            persona_id=persona_id,
            product=product,
            task=task,
        )

        results.append(result)

        # Store individual feedback.
        save_simulation_result(
            simulation_id=simulation_id,
            result=result,
        )

    # Analyze all collected feedback.
    analysis = analyze_feedback(results)

    common_problems = [
        item["problem"]
        for item in analysis["common_problems"]
    ]

    common_suggestions = [
        item["suggestion"]
        for item in analysis["common_suggestions"]
    ]

    average_satisfaction = analysis["average_satisfaction"]

    summary = (
        f"{len(results)} synthetic users tested "
        f"{product.product_name}. "
        f"Average satisfaction: {average_satisfaction}/5. "
    )

    if analysis["lowest_rated_feature"]:
        summary += (
            "Lowest-rated feature: "
            f"{analysis['lowest_rated_feature']['feature_name']}."
        )

    # Save final experiment statistics.
    update_experiment_summary(
        simulation_id=simulation_id,
        total_users=len(results),
        average_satisfaction=average_satisfaction,
        summary=summary,
    )

    return SimulationResponse(
        simulation_id=simulation_id,
        product_name=product.product_name,
        total_users=len(results),
        average_satisfaction=average_satisfaction,
        results=results,
        common_problems=common_problems,
        common_suggestions=common_suggestions,
        feedback_analysis=analysis,
        summary=summary,
    )

    
    

