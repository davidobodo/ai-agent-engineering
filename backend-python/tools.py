import json
import logging

from learning_progress import get_learning_progress

logger = logging.getLogger("uvicorn.error")

TOOLS = [
    {
        "type": "function",
        "name": "get_learning_progress",
        "description": (
            "Retrieve the learner's completed topics, "
            "current learning topic and recommended next topics. "
            "Use this when the learner asks about their progress "
            "or what they should learn next."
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

def execute_tool(name: str, arguments_json:str) -> str:
  if name != "get_learning_progress":
      raise ValueError(f"Unsupported tool: {name}")

  arguments = json.loads(arguments_json)

  if arguments != {}:
    raise ValueError("This tool expects no arguments.")

  logger.info("Executing tool: %s", name)
  
  result = get_learning_progress()
  return json.dumps(result)