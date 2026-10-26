async function readTutorStream(response: Response, onText: (text: string) => void): Promise<void> {
	if (!response.body) {
		throw new Error("The response has no readable stream");
	}

	const reader = response.body.getReader();
	const decoder = new TextDecoder();

	let buffer = "";
	let completed = false;

	function processLine(line: string) {
		if (!line.trim()) {
			return;
		}

		const value: unknown = JSON.parse(line);

		if (typeof value !== "object" || value === null) {
			throw new Error("Invalid stream event.");
		}

		const event = value as Record<string, unknown>;

		if (event.type === "delta" && typeof event.text === "string") {
			onText(event.text);
		} else if (event.type === "done") {
			completed = true;
		} else if (event.type === "error") {
			throw new Error(typeof event.message === "string" ? event.message : "This response failed.");
		} else {
			throw new Error("Unexpected stream event.");
		}
	}

	try {
		while (!completed) {
			const { value, done } = await reader.read();

			if (done) {
				buffer += decoder.decode();

				if (buffer.trim()) {
					processLine(buffer);
				}

				break;
			}

			buffer += decoder.decode(value, { stream: true });

			let newlineIndex = buffer.indexOf("\n");

			while (newlineIndex !== -1) {
				const line = buffer.slice(0, newlineIndex);
				buffer = buffer.slice(newlineIndex + 1);

				processLine(line);

				if (completed) {
					break;
				}

				newlineIndex = buffer.indexOf("\n");
			}
		}

		if (!completed) {
			throw new Error("The connection closed before the answer finished.");
		}
	} finally {
		await reader.cancel().catch(() => {});
		reader.releaseLock();
	}
}

export { readTutorStream };
