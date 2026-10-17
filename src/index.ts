import "dotenv/config";
import OpenAI from "openai";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

async function execModelRequest({
	apiKey,
	model,
	assistantAnswer,
	history,
	userMessage,
}: {
	apiKey?: string;
	model?: string;
	assistantAnswer: string;
	history: ChatMessage[];
	userMessage: ChatMessage;
}) {
	const client = new OpenAI({ apiKey });
	console.log("\nWaiting for the model...");

	// const startedAt = performance.now();
	// let firstTextAt: number | undefined;

	const stream = await client.responses.create({
		model,
		input: [...history, userMessage],
		stream: true,
	});

	let completed = false;

	for await (const event of stream) {
		if (event.type === "response.output_text.delta") {
			// if (firstTextAt === undefined && event.delta.length > 0) {
			// 	firstTextAt = performance.now();
			// }
			assistantAnswer += event.delta;
			process.stdout.write(event.delta);
		} else if (event.type === "response.completed") {
			// const completedAt = performance.now();

			// console.log("\n\n--- Measurements ---");
			completed = true;

			// if (firstTextAt !== undefined) {
			// 	const firstTextSeconds = (firstTextAt - startedAt) / 1000;

			// 	// console.log(`Time to first text: ${firstTextSeconds.toFixed(2)} seconds`);
			// }

			// const totalSeconds = (completedAt - startedAt) / 1000;
			// console.log(`Total response time: ${totalSeconds.toFixed(2)} seconds`);

			// console.log("\n\nResponse complete.");
			// console.log("Token usage:", event.response.usage);
		} else if (event.type === "response.failed") {
			throw new Error(event.response.error?.message ?? "The response failed");
		} else if (event.type === "response.incomplete") {
			throw new Error("The response ended before it was complete");
		} else if (event.type === "error") {
			throw new Error(event.message);
		}
	}

	if (!completed) {
		throw new Error("The stream ended without a completed response");
	}

	history.push(userMessage, {
		role: "assistant",
		content: assistantAnswer,
	});
}

type ChatMessage = {
	role: "user" | "assistant";
	content: string;
};

const tutorInstructions = `
You are a TypeScript tutor helping a React developer learn AI engineering.

Explain concepts in plain language.
Use examples connected to JavaScript, TypeScript, and React.
When asked for implementation help, explain the approach first.
Provide complete code only when the user explicitly asks for it.
If a question is ambiguous, ask a focused clarifying question.
If you are uncertain, say so.
`;
async function main(): Promise<void> {
	const apiKey = process.env.OPENAI_API_KEY?.trim();
	const model = process.env.OPENAI_MODEL?.trim();

	if (!apiKey || !model) {
		throw new Error("Set APIKEY and MODEL in .env file");
	}

	const history: ChatMessage[] = [];
	const terminal = createInterface({
		input: stdin,
		output: stdout,
	});

	try {
		while (true) {
			process.stdout.write("\n\n");

			const question = (await terminal.question("\nYou: ")).trim();

			if (question.toLowerCase() === "exit") {
				break;
			}

			const userMessage: ChatMessage = {
				role: "user",
				content: question,
			};

			let assistantAnswer = "";

			if (!question) {
				continue;
			}

			// await execModelRequest({
			// 	apiKey,
			// 	model,
			// 	assistantAnswer,
			// 	history,
			// 	userMessage,
			// });

			const client = new OpenAI({ apiKey });
			console.log("\nWaiting for the model...");

			// const startedAt = performance.now();
			// let firstTextAt: number | undefined;

			const stream = await client.responses.create({
				model,
				input: [...history, userMessage],
				stream: true,
				instructions: tutorInstructions,
				max_output_tokens: 800,
			});

			let completed = false;

			for await (const event of stream) {
				if (event.type === "response.output_text.delta") {
					// if (firstTextAt === undefined && event.delta.length > 0) {
					// 	firstTextAt = performance.now();
					// }
					assistantAnswer += event.delta;
					process.stdout.write(event.delta);
				} else if (event.type === "response.completed") {
					// const completedAt = performance.now();

					// console.log("\n\n--- Measurements ---");
					completed = true;

					// if (firstTextAt !== undefined) {
					// 	const firstTextSeconds = (firstTextAt - startedAt) / 1000;

					// 	// console.log(`Time to first text: ${firstTextSeconds.toFixed(2)} seconds`);
					// }

					// const totalSeconds = (completedAt - startedAt) / 1000;
					// console.log(`Total response time: ${totalSeconds.toFixed(2)} seconds`);

					// console.log("\n\nResponse complete.");
					// console.log("Token usage:", event.response.usage);
				} else if (event.type === "response.failed") {
					throw new Error(event.response.error?.message ?? "The response failed");
				} else if (event.type === "response.incomplete") {
					throw new Error("The response ended before it was complete");
				} else if (event.type === "error") {
					throw new Error(event.message);
				}
			}

			if (!completed) {
				throw new Error("The stream ended without a completed response");
			}

			history.push(userMessage, {
				role: "assistant",
				content: assistantAnswer,
			});
		}
	} finally {
		terminal.close();
	}

	// let question: string = "";

	// try {
	// 	question = (await terminal.question("Your question: ")).trim();
	// } catch (e) {
	// } finally {
	// 	terminal.close();
	// }

	// if (!question) {
	// 	console.log("Please enter a question.");
	// 	return;
	// }
}

main().catch((error: unknown) => {
	if (error instanceof OpenAI.APIError) {
		console.error(`API request failed (${error.status ?? "unknown status"}): ${error.message}`);
	} else if (error instanceof Error) {
		console.error(error.message);
	} else {
		console.error("An unexpected error occurred.");
	}

	process.exitCode = 1;
});
