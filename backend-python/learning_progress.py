def get_learning_progress() -> dict:
  return {
    "completed_topics": [
      "Making an LLM API request",
      "Streaming responses",
      "Conversation history",
      "Tutor instructions",
      "Building a backend endpoint",
      "Connecting React to the backend",
      "Streaming responses into React",
      "Migrating the backend to Python and FASTAPI"
    ],
    "current_topic": "Tool calling",
    "next_topics": [
      "Structured outputs",
      "Evaluating model responses",
      "Retrival-augmented generation"
    ]
  }

if __name__ == "__main__":
  import json

  progress = get_learning_progress()
  print(json.dumps(progress, indent=2))