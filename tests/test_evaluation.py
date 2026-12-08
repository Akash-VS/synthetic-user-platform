
from types import SimpleNamespace

from app.services.evaluation_service import (
    evaluate_persona_consistency
)


def test_consistent_beginner_persona():

    request = SimpleNamespace(
        persona_id=1,
        persona_profile={
            "risk_tolerance": "Low",
            "decision_style": "Guidance-seeking",
            "experience_level": "Beginner"
        },
        responses=[
            {
                "experience": (
                    "I prefer simple instructions and "
                    "step-by-step guidance. I am cautious "
                    "when trying unfamiliar features."
                )
            },
            {
                "experience": (
                    "As a beginner, I need tutorials and "
                    "help to understand advanced tools."
                )
            }
        ]
    )

    result = evaluate_persona_consistency(request)

    assert result["persona_id"] == 1
    assert result["total_responses"] == 2
    assert result["consistency_score"] > 0


def test_empty_trait_profile():

    request = SimpleNamespace(
        persona_id=2,
        persona_profile={},
        responses=[{"experience": "Testing"}]
    )

    result = evaluate_persona_consistency(request)

    assert result["consistency_score"] == 0
    assert result["consistency_level"] == "Not enough profile data"


def test_missing_trait_evidence():

    request = SimpleNamespace(
        persona_id=3,
        persona_profile={
            "risk_tolerance": "Low"
        },
        responses=[
            {
                "experience": (
                    "I enjoy exploring new products."
                )
            }
        ]
    )

    result = evaluate_persona_consistency(request)

    assert result["consistency_score"] == 0
    assert len(result["issues"]) > 0
