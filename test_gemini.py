
import os
from dotenv import load_dotenv
from google import genai

load_dotenv()

api_keys = os.getenv("GEMINI_API_KEYS", "").strip()
api_key = api_keys.split(",")[0].strip()

model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

client = genai.Client(api_key=api_key)

try:
    response = client.models.generate_content(
        model=model,
        contents="Reply with exactly: Gemini connection successful"
    )

    print("SUCCESS")
    print(response.text)

except Exception as error:
    print("FAILED")
    print(type(error).__name__)
    print(str(error))
