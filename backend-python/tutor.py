import os
from pathlib import Path

from dotenv import load_dotenv
from openai import AsyncOpenAI
from tools import TOOLS, execute_tool

env_path = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(env_path)

API_KEY = os.getenv("OPENAI_API_KEY", "").strip()
MODEL = os.getenv("OPENAI_MODEL", "").strip()


if not API_KEY or not MODEL:
  raise RuntimeError(
    "Set OPENAI_API_KEY and OPENAI_MODEL in your root .env file." 
  )

TUTOR_INSTRUCTIONS = """
When the learner asks about their recorded learning progress, 
completed topics or what to study next, use the 
get_learning_progress tool before answering.

Base your recommendations on the returned information. 
Do not invent completed topics.

For general programming questions, answer directly without
using the learning progress tool.
"""


# async def stream_tutor(client: AsyncOpenAI, messages: list[dict[str, str]],):
#   return await client.responses.create(
#     model=MODEL,
#     instructions=TUTOR_INSTRUCTIONS,
#     input=messages,
#     stream=True,
#     max_output_tokens=800
#   ) 

async def stream_tutor(client: AsyncOpenAI, messages: list[dict[str, str]]):
    conversation = list(messages)
    max_model_calls = 3

    for round_index in range(max_model_calls):
        completed_response = None
        stream = await client.responses.create(
            model=MODEL,
            instructions=TUTOR_INSTRUCTIONS,
            input=conversation,
            tools=TOOLS,
            parallel_tool_calls=False,
            stream=True,
            max_output_tokens=800,
        )

        try:
            async for event in stream:
                if event.type == "response.output_text.delta":
                    yield {"type": "delta", "text": event.delta}
                elif event.type == "response.completed":
                    completed_response = event.response
                elif event.type == "response.failed":
                    raise RuntimeError("Model response failed.")
                elif event.type == "response.incomplete":
                    raise RuntimeError("Model response incomplete.")
                elif event.type == "error":
                    raise RuntimeError("Model streaming error.")
        finally:
            await stream.close()

        if completed_response is None:
            raise RuntimeError("Stream ended unexpectedly.")

        tool_calls = [
            item for item in completed_response.output
            if item.type == "function_call"
        ]

        if not tool_calls:
            yield {"type": "done"}
            return

        if round_index == max_model_calls - 1:
            raise RuntimeError("Maximum model calls reached.")

        conversation.extend(completed_response.output)
        for tool_call in tool_calls:
            result = execute_tool(tool_call.name, tool_call.arguments)
            conversation.append({
                "type": "function_call_output",
                "call_id": tool_call.call_id,
                "output": result,
            })

        if completed_response.output_text:
            yield {"type": "delta", "text": "\n\n"}
