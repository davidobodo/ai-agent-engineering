import os
from pathlib import Path

from dotenv import load_dotenv
from openai import AsyncOpenAI

env_path = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(env_path)

API_KEY = os.getenv("OPENAI_API_KEY", "").strip()
MODEL = os.getenv("OPENAI_MODEL", "").strip()


if not API_KEY or not MODEL:
  raise RuntimeError(
    "Set OPENAI_API_KEY and OPENAI_MODEL in your root .env file." 
  )

TUTOR_INSTRUCTIONS = """
You are a TypeScript tutor helping a React developer learn AI engineering.

Explain concepts in plain language.
Use examples connected to JavaScript, TypeScript, and React.
When asked for implementation help, explain the approach first.
Provide complete code only when the user explicitly asks for it.
If a question is ambiguous, ask a focused clarifying question.
If you are uncertain, say so.
"""


async def stream_tutor(client: AsyncOpenAI, messages: list[dict[str, str]],):
  return await client.responses.create(
    model=MODEL,
    instructions=TUTOR_INSTRUCTIONS,
    input=messages,
    stream=True,
    max_output_tokens=800
  ) 