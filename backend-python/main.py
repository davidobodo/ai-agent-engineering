import asyncio
import json
import logging
from contextlib import asynccontextmanager
from typing import Literal

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, StreamingResponse
from openai import AsyncOpenAI
from pydantic import BaseModel, Field, field_validator

from tutor import API_KEY, stream_tutor

logger = logging.getLogger("uvicorn.error")

# Create one API client at startup and close it at shutdown
@asynccontextmanager
async def lifespan(app:FastAPI):
  async with AsyncOpenAI(api_key=API_KEY) as client:
    app.state.openai_client = client
    yield


app = FastAPI(lifespan=lifespan)

# Validate each conversation message.
class ChatMessage(BaseModel):
  role: Literal["user", "assistant"]
  content: str = Field(min_length=1, max_length=8000)

  @field_validator("content")
  @classmethod
  def reject_blank_content(cls, value: str) -> str:
    if not value.strip():
      raise ValueError("Message content cannot be blank.")
    return value

# Validate the complete request.
class ChatRequest(BaseModel):
  messages:list[ChatMessage] = Field(
    min_length=1,
    max_length=30
  )

  @field_validator("messages")
  @classmethod
  def require_final_user_message(cls, messages: list[ChatMessage],) -> list[ChatMessage]:
    if messages[-1].role != "user":
      raise ValueError("The final message must be from the user.")
    return messages


# Preserve the error shape expected by React.
@app.exception_handler(RequestValidationError)
async def handle_validation_error(_request:Request, _error: RequestValidationError):
  return JSONResponse(
    status_code=400,
    content={
      "error": (
        "Provide valid JSON containing 1-30 messages. "
        "Each message needs a user or assistant role and "
        "non-blank content of up to 8000 characters. "
        "The final message must be from the user. "
      )
    }
  )

@app.get("/health")
async def health():
  return {"status": "ok"}

# Each event is one JSON object followed by a newline.
def encode_event(event:dict) -> str:
  return json.dumps(event, ensure_ascii=False) + "\n"

@app.post("/chat")
async def chat(body: ChatRequest, request: Request):
  messages = [
    message.model_dump()
    for message in body.messages
  ]

  client = request.app.state.openai_client

  # Start the model request before sending streaming headers.
  try:
    stream = await stream_tutor(client, messages)
  except Exception:
    logger.exception("Unable to start tutor response.")

    return JSONResponse(
      status_code=502,
      content={
        "error": "Unable to start the tutor response."
      },
    )

  async def generate_events():
    try:
      async for event in stream:
        if event.type == "response.output_text.delta":
          yield encode_event({
            "type": "delta",
            "text": event.delta
          })

        elif event.type == "response.completed":
          yield encode_event({"type": "done"})
          return

        elif event.type == "response.failed":
          raise RuntimeError("The model response failed.")

        elif event.type == "response.incomplete":
          raise RuntimeError("The model response was incomplete.")

        elif event.type == "error":
          raise RuntimeError("The model stream returned an error")

      raise RuntimeError("The stream ended without a completed response.")

    except asyncio.CancelledError:
      # Allow cancellation when the browser disconnects
      raise

    except Exception:
      logger.exception("Tutor stream interrupted.")

      yield encode_event({
        "type": "error",
        "message": (
          "The response was interrupted. Please try again. "
        )
      })

    finally:
      # Release the upstream connection, including a cancellation
      await stream.close()

  return StreamingResponse(
    generate_events(),
    media_type="application/x-ndjson",
    headers={
      "Cache-Control": "no-cache, no-transform",
    }
  )
        
