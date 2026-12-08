
import os
import logging
from typing import Optional

from dotenv import load_dotenv
from groq import Groq
from google import genai
from google.genai import types

load_dotenv()

logger = logging.getLogger(__name__)


# --------------------------------------------------
# TASK TO MODEL TIER
# --------------------------------------------------

TASK_MODEL_TIERS = {
    "persona_generation": "light",
    "interview": "light",
    "survey": "light",
    "psychological_profile": "large",
    "website_features": "large",
    "user_simulation": "large",
    "consistency_validation": "large",
}


def get_api_keys(variable: str) -> list[str]:
    return [
        key.strip()
        for key in os.getenv(variable, "").split(",")
        if key.strip()
    ]


def get_model(provider: str, tier: str) -> str:
    if provider == "groq":
        variable = (
            "GROQ_LIGHT_MODEL"
            if tier == "light"
            else "GROQ_LARGE_MODEL"
        )
        default = (
            "openai/gpt-oss-20b"
            if tier == "light"
            else "openai/gpt-oss-120b"
        )
        return os.getenv(variable, default)

    if provider == "gemini":
        variable = (
            "GEMINI_LIGHT_MODEL"
            if tier == "light"
            else "GEMINI_LARGE_MODEL"
        )
        return os.getenv(
            variable,
            os.getenv("GEMINI_MODEL", "gemini-2.5-flash"),
        )

    raise ValueError(f"Unsupported provider: {provider}")


# --------------------------------------------------
# GROQ - PRIMARY PROVIDER
# --------------------------------------------------

def generate_with_groq(
    prompt: str,
    tier: str,
    json_mode: bool = False,
) -> str:

    keys = get_api_keys("GROQ_API_KEYS")

    if not keys:
        raise RuntimeError("GROQ_API_KEYS is not configured.")

    model = get_model("groq", tier)
    last_error = None

    for index, api_key in enumerate(keys, start=1):
        try:
            logger.info(
                "Trying Groq key %s of %s",
                index,
                len(keys),
            )

            client = Groq(
                api_key=api_key,
                timeout=60,
                max_retries=0,
            )

            request = {
                "model": model,
                "messages": [
                    {"role": "user", "content": prompt}
                ],
            }

            if json_mode:
                request["response_format"] = {
                    "type": "json_object"
                }

            response = client.chat.completions.create(**request)

            content = response.choices[0].message.content

            if not content:
                raise RuntimeError("Groq returned an empty response.")

            logger.info("Groq generation successful: %s", model)

            return content.strip()

        except Exception as error:
            last_error = error

            logger.warning(
                "Groq key %s failed: %s",
                index,
                type(error).__name__,
            )

    raise RuntimeError(
        "All configured Groq API keys failed."
    ) from last_error


# --------------------------------------------------
# GEMINI - FALLBACK PROVIDER
# --------------------------------------------------

def generate_with_gemini(
    prompt: str,
    tier: str,
    json_mode: bool = False,
    temperature: Optional[float] = None,
) -> str:

    keys = get_api_keys("GEMINI_API_KEYS")

    if not keys:
        raise RuntimeError("GEMINI_API_KEYS is not configured.")

    model = get_model("gemini", tier)
    last_error = None

    for index, api_key in enumerate(keys, start=1):
        try:
            logger.info(
                "Trying Gemini key %s of %s",
                index,
                len(keys),
            )

            client = genai.Client(api_key=api_key)

            config_options = {}

            if json_mode:
                config_options["response_mime_type"] = "application/json"

            if temperature is not None:
                config_options["temperature"] = temperature

            config = (
                types.GenerateContentConfig(**config_options)
                if config_options
                else None
            )

            response = client.models.generate_content(
                model=model,
                contents=prompt,
                config=config,
            )

            if not response.text:
                raise RuntimeError("Gemini returned an empty response.")

            logger.info("Gemini generation successful: %s", model)

            return response.text.strip()

        except Exception as error:
            last_error = error

            logger.warning(
                "Gemini key %s failed: %s",
                index,
                type(error).__name__,
            )

    raise RuntimeError(
        "All configured Gemini API keys failed."
    ) from last_error


# --------------------------------------------------
# CENTRAL PROVIDER FUNCTION
# --------------------------------------------------

def generate_ai_response(
    prompt: str,
    task: str,
    *,
    json_mode: bool = False,
    temperature: Optional[float] = None,
) -> str:

    if not prompt or not prompt.strip():
        raise ValueError("Prompt cannot be empty.")

    if task not in TASK_MODEL_TIERS:
        raise ValueError(f"Unknown AI task: {task}")

    tier = TASK_MODEL_TIERS[task]

    groq_keys = get_api_keys("GROQ_API_KEYS")
    gemini_keys = get_api_keys("GEMINI_API_KEYS")

    if not groq_keys and not gemini_keys:
        raise RuntimeError("No AI API keys are configured.")

    # First try all Groq keys.
    if groq_keys:
        try:
            return generate_with_groq(
                prompt=prompt,
                tier=tier,
                json_mode=json_mode,
            )
        except Exception:
            logger.exception(
                "Groq keys exhausted. Switching to Gemini."
            )

    # Then try all Gemini keys.
    if gemini_keys:
        return generate_with_gemini(
            prompt=prompt,
            tier=tier,
            json_mode=json_mode,
            temperature=temperature,
        )

    raise RuntimeError(
        "Groq failed and no Gemini fallback keys are configured."
    )
