import asyncio
import json

from openai import AsyncOpenAI

from learning_progress import get_learning_progress
from tutor import API_KEY, MODEL, TUTOR_INSTRUCTIONS

TOOLS = [
  {
    "type": "function",
    "name": "get_learning_progress",
    "description": (
      "Get the learner's recorded completed topics, "
      "current topic, and suggested next topics. "
      "Use this when answering questions about their progress "
      "or what they should study next."
    ),
    "parameters": {
      "type": "object",
      "properties": {},
      "required": [],
      "additionalProperties": False
    },
    "strict": True
  }
]

async def main():
  question = input("Your question: ").strip()

  if not question:
    return 

  conversation = [
    {
      "role": "user",
      "content": question
    }
  ]

  async with AsyncOpenAI(api_key=API_KEY) as client:
    # A limit prevents an endless sequence of tool requests.
    for _ in range(3):
      response = await client.responses.create(
        model=MODEL,
        instructions=TUTOR_INSTRUCTIONS,
        input=conversation,
        tools=TOOLS,
        parallel_tool_calls=False,
        max_output_tokens=800
      )

      if response.status != "completed":
        raise RuntimeError("The model response was incomplete.")

      # Preserve all model output, including tool-call items.
      conversation.extend(response.output)

      tool_calls = [
        item
        for item in response.output
        if item.type == "function_call"
      ]

      # If no tool was requested, this is the final answer.
      if not tool_calls:
        print("\nTutor:")
        print(response.output_text or "(No text returned.)")
        return

      for tool_call in tool_calls:
        print(f"\nTool requested: {tool_call.name}")

        # Only execute a function we explicitly allow.
        if tool_call.name != "get_learning_progress":
          raise ValueError(
            f"Unsupported tool: {tool_call.name}"
          )

        arguments = json.loads(tool_call.arguments)

        # This particular function accepts no arguments.
        if arguments != {}:
          raise ValueError(
            "get_learning_progress expects no arguments"
          )

        result = get_learning_progress()

        print("Tool result:")
        print(json.dumps(result, indent=2))

        # Send the result back, matched to the original call.
        conversation.append(
          {
            "type": "function_call_output",
            "call_id": tool_call.call_id,
            "output": json.dumps(result)
          }
        )

    raise RuntimeError("The tool-call round limit was reached.")



if __name__ == "__main__":
  asyncio.run(main())
    