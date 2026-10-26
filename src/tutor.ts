import "dotenv/config";
import OpenAI from "openai";

type ChatMessage = {
	role: "user" | "assistant";
	content: string;
};

const apiKey = process.env.OPENAI_API_KEY?.trim();
const model = process.env.OPENAI_MODEL?.trim();

if (!apiKey || !model) {
	throw new Error("Set APIKEY and MODEL in .env file");
}

const client = new OpenAI({ apiKey });

const tutorInstructions = `
You are a TypeScript tutor helping a React developer learn AI engineering.

Explain concepts in plain language.
Use examples connected to JavaScript, TypeScript, and React.
When asked for implementation help, explain the approach first.
Provide complete code only when the user explicitly asks for it.
If a question is ambiguous, ask a focused clarifying question.
If you are uncertain, say so.
`;

async function askTutor(messages: ChatMessage[]) {
	const response = await client.responses.create({
		model: model!,
		instructions: tutorInstructions,
		input: messages,
		max_output_tokens: 800,
	});

	if (response.status !== "completed") {
		throw new Error("The model did not complete its reponse");
	}

	if (!response.output_text.trim()) {
		throw new Error("The model returned no text.");
	}

	return {
		answer: response.output_text,
		usage: response.usage,
	};
}

async function streamTutor(messages: ChatMessage[], signal: AbortSignal) {
	return client.responses.create(
		{
			model: model!,
			instructions: tutorInstructions,
			input: messages,
			stream: true,
			max_output_tokens: 800,
		},
		{ signal },
	);
}

// ---------------------------------------------------------
// EXPORTS
// ---------------------------------------------------------
export { askTutor, streamTutor };
export type { ChatMessage };
