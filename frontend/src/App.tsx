import { useState, type FormEvent } from "react";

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

		const userMessage: ChatMessage = {
			role: "user",
			content: question,
		};

		const requestMessages = [...messages, userMessage];

		setMessages(requestMessages);
		setInput("");
		setError("");
		setIsLoading(true);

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

			const data = await response.json();

			if (!response.ok) {
				throw new Error(data.error ?? "Unable to get a response.");
			}

			if (typeof data.answer !== "string" || !data.answer.trim()) {
				throw new Error("The server returned an invalid answer.");
			}

			setMessages([
				...requestMessages,
				{
					role: "assistant",
					content: data.answer,
				},
			]);
		} catch (error: unknown) {
			// Restore the previous conversation and question for retry.
			setMessages(messages);
			setInput(question);

			setError(error instanceof Error ? error.message : "Something went wrong.");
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
