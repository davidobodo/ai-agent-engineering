import "dotenv/config";
import OpenAI from "openai";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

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

	let question: string = "";

	try {
		question = (await terminal.question("Your question: ")).trim();
	} catch (e) {
	} finally {
		terminal.close();
	}

	if (!question) {
		console.log("Please enter a question.");
		return;
	}

	const client = new OpenAI({ apiKey });
	console.log("\nWaiting for the model...");

	const startedAt = performance.now();

	const response = await client.responses.create({
		model,
		input: question,
	});

	const elapsedSeconds = (performance.now() - startedAt) / 1000;

	console.log("\nAnswer:");
	console.log(response.output_text || "(No text was returned.)");

	console.log(`\nRequest duration: ${elapsedSeconds.toFixed(2)} seconds`);

	if (response.usage) {
		console.log(`Input tokens: ${response.usage.input_tokens}`);
		console.log(`Output tokens: ${response.usage.output_tokens}`);
		console.log(`Total tokens: ${response.usage.total_tokens}`);
	}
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
