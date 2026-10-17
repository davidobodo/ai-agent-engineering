import express from "express";
import type { ErrorRequestHandler } from "express";
import { askTutor, type ChatMessage } from "./tutor.js";

const app = express();
const port = 3001;

app.use(express.json({ limit: "64kb" }));

function isChatMessage(value: unknown): value is ChatMessage {
	if (typeof value !== "object" || value === null) {
		return false;
	}

	const message = value as Record<string, unknown>;

	return (
		(message.role === "user" || message.role === "assistant") &&
		typeof message.content === "string" &&
		message.content.trim().length > 0 &&
		message.content.length <= 8000
	);
}

app.get("/health", (_req, res) => {
	res.json({ status: "ok" });
});

app.post("/chat", async (req, res) => {
	const messages: unknown = req.body.messages;

	if (!Array.isArray(messages) || messages.length === 0 || messages.length > 30 || !messages.every(isChatMessage)) {
		res.status(400).json({
			error: "Provide 1–30 messages with a user or assistant role and non-empty content of up to 8000 characters.",
		});
		return;
	}

	if (messages[messages.length - 1]?.role !== "user") {
		res.status(400).json({
			error: "The final message must be from the user.",
		});
		return;
	}

	// Pick only the fields our application accepts.
	const validatedMessages: ChatMessage[] = messages.map(({ role, content }) => ({ role, content }));

	try {
		const result = await askTutor(validatedMessages);
		res.json(result);
	} catch (error: unknown) {
		console.error("Tutor request failed:", error instanceof Error ? error.message : "Unknown error");

		res.status(502).json({
			error: "Unable to get a complete tutor response. Please try again",
		});
	}
});

const handleRequestError: ErrorRequestHandler = (error, _req, res, _next) => {
	if (error.type === "entity.parse.failed") {
		res.status(400).json({ error: "Request body must contain valid JSON." });
		return;
	}

	if (error.type === "entity.too.large") {
		res.status(413).json({ error: "Request body is too large." });
		return;
	}

	res.status(500).json({ error: "An unexpected server error occurred" });
};

app.use(handleRequestError);

app.listen(port, "127.0.0.1", () => {
	console.log(`Tutor server running at http://127.0.0.1:${port}`);
});
