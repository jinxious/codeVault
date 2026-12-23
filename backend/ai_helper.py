import os
import json
import base64
from pathlib import Path
from dotenv import load_dotenv
from openai import OpenAI

env_path = Path(__file__).resolve().parent / ".env"
if env_path.exists():
    load_dotenv(dotenv_path=env_path)
else:
    load_dotenv()

# Groq API (fast text inference for Explain & Smart Fix)
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-20b")

# OpenRouter API (used for Photo-to-Code vision, and as fallback for text)
OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY", "")

# Free multimodal model
AI_MODEL = os.getenv("AI_MODEL", "qwen/qwen3.8-27b:free")


def get_client():
    if not OPENROUTER_API_KEY:
        return None

    try:
        return OpenAI(
            api_key=OPENROUTER_API_KEY,
            base_url="https://openrouter.ai/api/v1",
            timeout=35.0
        )
    except Exception as e:
        print(f"Failed to initialize AI Client: {e}")
        return None


def get_text_client():
    """Prefer Groq for fast text generation (Explain / Smart Fix), fallback to OpenRouter."""
    if GROQ_API_KEY:
        try:
            client = OpenAI(
                api_key=GROQ_API_KEY,
                base_url="https://api.groq.com/openai/v1",
                timeout=20.0
            )
            return client, GROQ_MODEL
        except Exception as e:
            print(f"Failed to initialize Groq Client: {e}")

    client = get_client()
    if client:
        return client, AI_MODEL
    return None, None


def _strip_code_fences(text: str) -> str:
    if not isinstance(text, str):
        return ""
    cleaned = text.strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        if lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        cleaned = "\n".join(lines).strip()
    return cleaned


def _parse_json_response(text: str) -> dict:
    cleaned = _strip_code_fences(text)
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start != -1 and end != -1 and end > start:
            return json.loads(cleaned[start:end + 1])
        raise


def _call_json_chat(client, model: str, messages: list, max_tokens: int = 2000) -> dict:
    """Call chat completions expecting JSON, retrying without strict json_object mode if a provider rejects it."""
    try:
        response = client.chat.completions.create(
            model=model,
            messages=messages,
            response_format={"type": "json_object"},
            max_tokens=max_tokens
        )
        return _parse_json_response(response.choices[0].message.content)
    except Exception as e:
        err_str = str(e).lower()
        if "json" in err_str or "400" in err_str:
            response = client.chat.completions.create(
                model=model,
                messages=[
                    {
                        "role": "system",
                        "content": "Respond with ONLY a single valid JSON object. Escape newlines inside strings properly. No markdown fences."
                    },
                    *messages
                ],
                max_tokens=max_tokens
            )
            return _parse_json_response(response.choices[0].message.content)
        raise


# 1. PHOTO TO CODE
def extract_code_from_image(
    image_bytes: bytes,
    mime_type: str = "image/png"
) -> dict:

    client = get_client()

    if not client:
        return {
            "extracted_code": (
                "# [Note: Set OPENROUTER_API_KEY in backend/.env "
                "to use live AI extraction]\n\n"
                "# Demo Extracted Code:\n"
                "def bubble_sort(arr):\n"
                "    n = len(arr)\n"
                "    for i in range(n):\n"
                "        for j in range(0, n - i - 1):\n"
                "            if arr[j] > arr[j + 1]:\n"
                "                arr[j], arr[j + 1] = "
                "arr[j + 1], arr[j]\n"
                "    return arr"
            ),
            "language": "python",
            "notes": "Demo response (no API key configured)"
        }

    # Convert image bytes to base64
    image_base64 = base64.b64encode(image_bytes).decode("utf-8")

    prompt = """
    Extract all programming code visible in this image accurately.

    Return ONLY a valid JSON object in this exact format:

    {
      "extracted_code": "the extracted source code as a string",
      "language": "the detected programming language"
    }

    Do not explain the code.
    Do not add markdown.
    Preserve indentation and formatting as accurately as possible.
    """

    try:
        response = client.chat.completions.create(
            model=AI_MODEL,
            messages=[
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "text",
                            "text": prompt
                        },
                        {
                            "type": "image_url",
                            "image_url": {
                                "url": (
                                    f"data:{mime_type};base64,"
                                    f"{image_base64}"
                                )
                            }
                        }
                    ]
                }
            ],
            response_format={"type": "json_object"},
            max_tokens=1200
        )

        text = response.choices[0].message.content.strip()

        return _parse_json_response(text)

    except Exception as e:
        return {
            "extracted_code": f"// Error reading image: {str(e)}",
            "language": "text",
            "error": str(e)
        }


# 2. SMART FIX
def smart_fix_code(code: str, language: str) -> dict:

    client, model = get_text_client()

    if not client:
        return {
            "issues": [
                "Demo issue: Possible missing edge case "
                "check for empty input or syntax warning."
            ],
            "fixed_code": (
                code +
                "\n\n# [AI Smart Fix Suggestion]: "
                "Added comments and validated types."
            ),
            "explanation": (
                "Demo Smart Fix: AI checks for syntax bugs, "
                "edge conditions, and missing brackets."
            )
        }

    prompt = f"""
    You are a senior software engineer fixing bugs in {language} code.

    Carefully analyze the code below and identify:
    - Syntax errors
    - Logical errors and bugs
    - Missing edge cases or uninitialized variables
    - Wrong format specifiers, types, or bounds errors

    CRITICAL RULES FOR "fixed_code":
    1. Apply EVERY fix for every issue you list in "issues".
    2. Return the COMPLETE, ready-to-run corrected source code (never omit lines or write "...").
    3. Do NOT wrap "fixed_code" in markdown backticks (no ```).
    4. Preserve proper indentation and newlines (escaped as \\n inside JSON).
    5. Do not rewrite working parts unnecessarily.

    Code:
    ```{language}
    {code}
    ```

    Return ONLY a valid JSON object in this exact format:
    {{
      "issues": [
        "short description of each issue found"
      ],
      "fixed_code": "the complete corrected code as a plain string",
      "explanation": "short summary of what was fixed"
    }}
    """

    try:
        result = _call_json_chat(
            client,
            model,
            [{"role": "user", "content": prompt}],
            max_tokens=2000
        )

        raw_fixed = _strip_code_fences(result.get("fixed_code", ""))
        raw_issues = result.get("issues", [])
        if isinstance(raw_issues, str):
            raw_issues = [raw_issues]
        elif not isinstance(raw_issues, list):
            raw_issues = []

        return {
            "issues": [str(item).strip() for item in raw_issues if str(item).strip()],
            "fixed_code": raw_fixed if raw_fixed else code,
            "explanation": str(result.get("explanation", "")).strip()
        }

    except Exception as e:
        return {
            "issues": [
                f"Error during AI analysis: {str(e)}"
            ],
            "fixed_code": code,
            "explanation": (
                "Could not complete smart fix at this time."
            )
        }


# 3. AI CODE EXPLANATION (IN HINGLISH)
def explain_code_hinglish(code: str, language: str) -> dict:

    client, model = get_text_client()

    if not client:
        return {
            "explanation": (
                "Ye Code Nest ka basic demo explanation hai.\n\n"
                "1. Ye function data ko process karta hai step by step.\n"
                "2. Loop har item pe iterate karta hai aur conditions "
                "match karta hai.\n"
                "3. Simple, readable aur understandable code structure "
                "follow kiya gaya hai."
            ),
            "time_complexity": "O(n)",
            "space_complexity": "O(1)"
        }

    prompt = f"""
    You are a friendly programming teacher explaining code
    to a college student.

    Explain this {language} code in easy natural HINGLISH.

    Code:

    ```{language}
    {code}
    ```

    Explain:

    1. Code ka main goal kya hai.
    2. Code step-by-step kaise kaam karta hai.
    3. Important variables, loops and conditions.
    4. Time Complexity.
    5. Space Complexity.

    The explanation should sound like a helpful teacher,
    not a formal textbook.

    Return ONLY a valid JSON object:

    {{
      "explanation": "detailed Hinglish explanation",
      "time_complexity": "e.g. O(n)",
      "space_complexity": "e.g. O(1)"
    }}

    Do not add markdown outside the JSON.
    """

    try:
        return _call_json_chat(
            client,
            model,
            [{"role": "user", "content": prompt}],
            max_tokens=2000
        )

    except Exception as e:
        return {
            "explanation": (
                f"Explanation generate karne mein "
                f"error aaya: {str(e)}"
            ),
            "time_complexity": "N/A",
            "space_complexity": "N/A"
        }