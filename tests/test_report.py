
from app.services.report_service import create_report_data


def test_report_data_generation():

    simulation = {
        "simulation_id": "test-123",
        "product_name": "Figma",
        "total_users": 1,
        "average_satisfaction": 4,
        "summary": "Positive feedback.",
        "results": [
            {
                "persona_name": "Junior Developer",
                "feature_evaluations": [
                    {
                        "feature_name": "Navigation",
                        "rating": 4,
                        "experience": "Easy to use",
                        "problem": "No major problem",
                        "suggestion": "Add shortcuts"
                    }
                ]
            }
        ],
        "common_problems": [],
        "common_suggestions": [],
        "feedback_analysis": {}
    }

    report = create_report_data(simulation)

    assert report["simulation_id"] == "test-123"
    assert report["product_name"] == "Figma"
    assert report["total_users"] == 1
    assert len(report["feature_evaluations"]) == 1
    assert report["feature_evaluations"][0]["rating"] == 4
