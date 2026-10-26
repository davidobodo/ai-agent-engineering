import { useState, type FormEvent } from "react";
import { readTutorStream } from "./readTutorStream";

type ChatMessage = {
	role: "user" | "assistant";
	content: string;
};

export default function App() {
	const [messages, setMessages] = useState<ChatMessage[]>([]);
	const [input, setInput] = useState("");
	const [isLoading, setIsLoading] = useState(false);
	const [error, setError] = useState("");

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();

		const question = input.trim();

		if (!question || isLoading) {
			return;
		}

		const previousMessages = messages;

		const userMessage: ChatMessage = {
			role: "user",
			content: question,
		};

		const requestMessages = [...previousMessages, userMessage];

		setMessages(requestMessages);
		setInput("");
		setError("");
		setIsLoading(true);

		let receivedText = false;

		try {
			const response = await fetch("/api/chat", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					messages: requestMessages,
				}),
			});

			// const data = await response.json();

			if (!response.ok) {
				const data = await response.json().catch(() => null);
				throw new Error(typeof data?.error === "string" ? data.error : "Unable to get a response.");
			}

			// Create one empty assistant message.

			const assistantIndex = requestMessages.length;

			setMessages([...requestMessages, { role: "assistant", content: "" }]);

			await readTutorStream(response, (text) => {
				if (text.length > 0) {
					receivedText = true;
				}

				// Append each chunk to that same message
				setMessages((currMessage) => {
					return currMessage.map((message, index) =>
						index === assistantIndex
							? {
									...message,
									content: message.content + text,
								}
							: message,
					);
				});
			});

			if (!receivedText) {
				throw new Error("The tutor returned no text.");
			}

			// if (typeof data.answer !== "string" || !data.answer.trim()) {
			// 	throw new Error("The server returned an invalid answer.");
			// }

			// setMessages([
			// 	...requestMessages,
			// 	{
			// 		role: "assistant",
			// 		content: data.answer,
			// 	},
			// ]);
		} catch (error: unknown) {
			// Remove the failed exchange so partial text isn't reused as history
			setMessages(previousMessages);
			setInput(question);

			const message = error instanceof Error ? error.message : "Something went wrong.";

			setError(receivedText ? `The partial answeer was discarded. ${message}` : message);
		} finally {
			setIsLoading(false);
		}
	}

	function startNewChat() {
		setMessages([]);
		setInput("");
		setError("");
	}

	return (
		<main>
			<h1>TypeScript Tutor</h1>

			<button type="button" onClick={startNewChat} disabled={isLoading}>
				New chat
			</button>

			<section aria-label="Conversation" aria-live="polite">
				{messages.map((message, index) => (
					<article key={index}>
						<strong>{message.role === "user" ? "You" : "Tutor"}</strong>

						<p style={{ whiteSpace: "pre-wrap" }}>{message.content}</p>
					</article>
				))}

				{isLoading && <p>Thinking...</p>}
			</section>

			{error && <p role="alert">{error}</p>}

			<form onSubmit={handleSubmit}>
				<label htmlFor="question">Your question</label>

				<textarea
					id="question"
					value={input}
					onChange={(event) => setInput(event.target.value)}
					disabled={isLoading}
					rows={4}
				/>

				<button type="submit" disabled={isLoading || !input.trim()}>
					{isLoading ? "Sending..." : "Send"}
				</button>
			</form>
		</main>
	);
}
