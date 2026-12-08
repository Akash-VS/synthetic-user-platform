
import re


TRAIT_KEYWORDS = {
    "risk_tolerance": {
        "low": [
            "careful", "cautious", "safe", "avoid risk",
            "uncertain", "guidance"
        ],
        "high": [
            "experiment", "risk", "try", "explore",
            "innovative", "adventure"
        ]
    },
    "decision_style": {
        "analytical": [
            "compare", "analyze", "evidence", "research",
            "evaluate", "data"
        ],
        "impulsive": [
            "immediately", "quickly", "without hesitation",
            "instantly"
        ],
        "guidance-seeking": [
            "guidance", "instructions", "tutorial",
            "help", "step-by-step", "support"
        ]
    },
    "experience_level": {
        "beginner": [
            "beginner", "simple", "basic", "learn",
            "guidance", "instructions"
        ],
        "expert": [
            "advanced", "efficient", "technical",
            "optimization", "complex"
        ]
    }
}


def normalize(value):
    if value is None:
        return ""

    if isinstance(value, (list, tuple, set)):
        return " ".join(normalize(item) for item in value)

    if isinstance(value, dict):
        return " ".join(normalize(item) for item in value.values())

    return str(value).lower()


def count_trait_evidence(text, keywords):
    return sum(
        1 for keyword in keywords
        if re.search(
            r"(?<!\w)" + re.escape(keyword) + r"(?!\w)",
            text
        )
    )


def evaluate_persona_consistency(request):
    profile = request.persona_profile
    responses = request.responses

    all_response_text = " ".join(
        normalize(response)
        for response in responses
    )

    checks = {}
    issues = []

    total_checks = 0
    passed_checks = 0

    for trait_name, categories in TRAIT_KEYWORDS.items():

        trait_value = normalize(profile.get(trait_name))

        if not trait_value:
            continue

        # Identify the closest known category.
        matched_category = None

        for category in categories:
            if category in trait_value:
                matched_category = category
                break

        if matched_category is None:
            continue

        keywords = categories[matched_category]

        evidence_count = count_trait_evidence(
            all_response_text,
            keywords
        )

        total_checks += 1

        passed = evidence_count > 0

        if passed:
            passed_checks += 1
        else:
            issues.append(
                f"No clear textual evidence of the "
                f"{trait_name} trait ({matched_category}) "
                f"was found in the supplied responses."
            )

        checks[trait_name] = {
            "profile_value": trait_value,
            "matched_category": matched_category,
            "evidence_count": evidence_count,
            "passed": passed
        }

    if total_checks == 0:
        consistency_score = 0.0
        consistency_level = "Not enough profile data"
    else:
        consistency_score = round(
            (passed_checks / total_checks) * 100,
            2
        )

        if consistency_score >= 80:
            consistency_level = "High indicator"
        elif consistency_score >= 50:
            consistency_level = "Moderate indicator"
        else:
            consistency_level = "Low indicator"

    return {
        "persona_id": request.persona_id,
        "total_responses": len(responses),
        "consistency_score": consistency_score,
        "consistency_level": consistency_level,
        "issues": issues,
        "checks": checks,
        "limitations": [
            "This is a rule-based textual consistency check.",
            "Keyword matches do not prove realistic human behavior.",
            "A missing keyword does not necessarily mean a contradiction.",
            "The result should be validated using expert review "
            "and real-user research where possible."
        ]
    }
