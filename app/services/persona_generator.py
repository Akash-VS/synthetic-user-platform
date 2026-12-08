
import json

from pydantic import BaseModel

from app.database.repository import get_generation_context
from app.services.llm_provider import generate_ai_response


class Persona(BaseModel):
    role: str
    experience_level: str
    skills: list[str]
    goals: list[str]
    preferences: list[str]
    challenges: list[str]
    working_style: str


def generate_persona(role: str, experience: str, goal: str) -> Persona:

    # Retrieve existing persona context from SQLite.
    context = get_generation_context(role, goal)
    context_json = json.dumps(context, indent=2)

    prompt = f"""
Generate one fictional synthetic Figma user persona.

User input:
- Role: {role}
- Experience: {experience}
- Goal: {goal}

Retrieved context from SQLite:
{context_json}

Instructions:
1. Use the retrieved personas as reference for relevant skills,
   goals, preferences, usability needs, and working styles.
2. Create a new persona tailored to the requested role and goal.
3. Do not copy an existing persona verbatim.
4. Use the research sources only when they are available.
5. Do not invent research findings or claim unsupported facts.
6. Clearly treat the generated persona as synthetic, not a real person.

Return valid JSON with exactly these fields:
role, experience_level, skills, goals,
preferences, challenges, working_style.

Skills, goals, preferences, and challenges must be lists
of strings. All other fields must be strings.
"""

    # Generate using Groq first, Gemini as fallback.
    response = generate_ai_response(
        prompt,
        task="persona_generation",
        json_mode=True,
    )

    try:
        data = json.loads(response)
        return Persona.model_validate(data)

    except Exception as error:
        raise RuntimeError(
            "AI returned an invalid persona response."
        ) from error
