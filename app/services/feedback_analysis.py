
from collections import defaultdict

from app.schemas.simulation_schema import SimulatedUserResult


def analyze_feedback(results: list[SimulatedUserResult]):
    """
    Analyze feedback collected from multiple synthetic personas.
    """

    if not results:
        raise ValueError("No simulation results available for analysis.")

    # 1. Calculate average ratings for each feature.
    feature_ratings = defaultdict(list)

    for result in results:
        for evaluation in result.feature_evaluations:
            feature_ratings[evaluation.feature_name].append(
                evaluation.rating
            )

    feature_analysis = []

    for feature_name, ratings in feature_ratings.items():
        feature_analysis.append({
            "feature_name": feature_name,
            "average_rating": round(
                sum(ratings) / len(ratings), 2
            ),
            "total_ratings": len(ratings),
            "highest_rating": max(ratings),
            "lowest_rating": min(ratings),
        })

    # Sort features from lowest to highest average rating.
    feature_analysis.sort(
        key=lambda item: item["average_rating"]
    )

    # 2. Count problems mentioned by different personas.
    problem_counts = defaultdict(set)

    for result in results:
        # Avoid counting the same problem twice for one persona.
        unique_problems = {
            problem.strip().casefold()
            for problem in result.main_problems
            if problem.strip()
        }

        for problem in unique_problems:
            problem_counts[problem].add(result.persona_id)

    common_problems = [
        {
            "problem": problem,
            "persona_count": len(persona_ids),
        }
        for problem, persona_ids in problem_counts.items()
    ]

    common_problems.sort(
        key=lambda item: item["persona_count"],
        reverse=True,
    )

    # 3. Count improvement suggestions.
    suggestion_counts = defaultdict(set)

    for result in results:
        unique_suggestions = {
            suggestion.strip().casefold()
            for suggestion in result.suggestions
            if suggestion.strip()
        }

        for suggestion in unique_suggestions:
            suggestion_counts[suggestion].add(result.persona_id)

    common_suggestions = [
        {
            "suggestion": suggestion,
            "persona_count": len(persona_ids),
        }
        for suggestion, persona_ids in suggestion_counts.items()
    ]

    common_suggestions.sort(
        key=lambda item: item["persona_count"],
        reverse=True,
    )

    # 4. Calculate overall satisfaction.
    average_satisfaction = round(
        sum(
            result.overall_satisfaction
            for result in results
        ) / len(results),
        2,
    )

    # 5. Identify the highest and lowest-rated features.
    highest_rated_feature = (
        max(
            feature_analysis,
            key=lambda item: item["average_rating"],
        )
        if feature_analysis else None
    )

    lowest_rated_feature = (
        min(
            feature_analysis,
            key=lambda item: item["average_rating"],
        )
        if feature_analysis else None
    )

    return {
        "total_users": len(results),
        "average_satisfaction": average_satisfaction,
        "feature_analysis": feature_analysis,
        "highest_rated_feature": highest_rated_feature,
        "lowest_rated_feature": lowest_rated_feature,
        "common_problems": common_problems,
        "common_suggestions": common_suggestions,
    }
