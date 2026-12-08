
import json
import logging

from app.schemas.feature_schema import (
    FeatureIdentificationRequest,
    FeatureIdentificationResponse,
)
from app.services.llm_provider import generate_ai_response

logger = logging.getLogger(__name__)

logger = logging.getLogger(__name__)


def parse_gemini_json(response_text: str):
    """Extract JSON even if Gemini wraps it in Markdown."""

    if not response_text:
        raise ValueError("Gemini returned an empty response.")

    cleaned = response_text.strip()

    # Remove Markdown code fences if present.
    if cleaned.startswith("```"):
        cleaned = cleaned.split("\n", 1)[-1]

        if cleaned.endswith("```"):
            cleaned = cleaned[:-3]

        cleaned = cleaned.strip()

        if cleaned.lower().startswith("json"):
            cleaned = cleaned[4:].strip()

    try:
        return json.loads(cleaned)

    except json.JSONDecodeError:
        # Try extracting the first JSON object from surrounding text.
        decoder = json.JSONDecoder()

        start = cleaned.find("{")

        if start == -1:
            raise ValueError("No JSON object found in Gemini response.")

        try:
            result, _ = decoder.raw_decode(cleaned[start:])
            return result

        except json.JSONDecodeError as error:
            raise ValueError(
                "Gemini returned malformed JSON. Check backend logs."
            ) from error






def prepare_website_evidence(request: FeatureIdentificationRequest):
    """Prepare compact website evidence for Gemini analysis."""

    return {
        "website_url": request.website_url,
        "page_title": request.page_title,

        # Website structure
        "pages": request.pages[:5],

        # Main page content
        "headings": request.headings[:40],

        # Interactive elements
        "buttons": request.buttons[:40],
        "links": request.links[:40],

        # User input elements
        "forms": request.forms[:10],
        "input_fields": request.input_fields[:20]
    }



def identify_website_features(
    request: FeatureIdentificationRequest,
) -> FeatureIdentificationResponse:

    website_evidence = prepare_website_evidence(request)

    prompt = f"""
You are an expert website usability researcher.

Analyze the following website inspection evidence and identify
meaningful website features that can be evaluated through
synthetic user research.

WEBSITE EVIDENCE:
{json.dumps(website_evidence, ensure_ascii=False, indent=2)}

YOUR TASK:

1. Identify meaningful user-facing features.
2. Group related buttons, links, headings and form elements
   into logical features.
3. Avoid treating every individual link or button as a separate feature.
4. Associate each feature with the relevant page URL.
5. Explain each feature using the available evidence.
6. Suggest realistic usability-testing tasks for each feature.
7. Assign confidence as High, Medium or Low.
8. Mention limitations when the available evidence is insufficient.
9. Do not invent functionality that cannot be supported by the evidence.
10. If an element's actual behavior is unknown, explicitly mention that.

Return ONLY valid JSON in this exact structure:

{{
  "website_url": "string",
  "website_name": "string",
  "total_features_identified": 0,
  "features": [
    {{
      "feature_id": "F001",
      "feature_name": "string",
      "description": "string",
      "category": "string",
      "page_url": "string",
      "evidence": ["string"],
      "suggested_tasks": ["string"],
      "confidence": "High",
      "limitations": ["string"]
    }}
  ],
  "overall_observations": ["string"]
}}

Keep the results concise and evidence-based.
If no meaningful features can be identified, return an empty
features array.
"""

    try:
        response_text = generate_ai_response(
            prompt,
            task="website_features",
            json_mode=True,
        )

        if not response_text:
            raise ValueError("AI returned an empty response.")

        result = parse_gemini_json(response_text)

        validated_result = FeatureIdentificationResponse(**result)

        return validated_result

    except Exception:
        logger.exception("Website feature identification failed.")
        raise

