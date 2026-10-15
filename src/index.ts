import "dotenv/config";
import OpenAI from "openai";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

async function execModelRequest({ apiKey, model, question }: { apiKey?: string; model?: string; question: string }) {
	const client = new OpenAI({ apiKey });
	console.log("\nWaiting for the model...");

	const startedAt = performance.now();
	let firstTextAt: number | undefined;

	const stream = await client.responses.create({
		model,
		input: question,
		stream: true,
	});

	let completed = false;

	for await (const event of stream) {
		if (event.type === "response.output_text.delta") {
			if (firstTextAt === undefined && event.delta.length > 0) {
				firstTextAt = performance.now();
			}
			process.stdout.write(event.delta);
		} else if (event.type === "response.completed") {
			const completedAt = performance.now();

			console.log("\n\n--- Measurements ---");
			completed = true;

			if (firstTextAt !== undefined) {
				const firstTextSeconds = (firstTextAt - startedAt) / 1000;

				// console.log(`Time to first text: ${firstTextSeconds.toFixed(2)} seconds`);
			}

			const totalSeconds = (completedAt - startedAt) / 1000;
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
}

async function main(): Promise<void> {
	const apiKey = process.env.OPENAI_API_KEY?.trim();
	const model = process.env.OPENAI_MODEL?.trim();

	if (!apiKey || !model) {
		throw new Error("Set APIKEY and MODEL in .env file");
	}

	const terminal = createInterface({
		input: stdin,
		output: stdout,
	});

	try {
		while (true) {
			const question = (await terminal.question("\nYou: ")).trim();

			if (question.toLowerCase() === "exit") {
				break;
			}

			if (!question) {
				continue;
			}

			await execModelRequest({
				apiKey,
				model,
				question,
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
