async function request(url, options) {
    let response;
    try {
        response = await fetch(url, options);
    } catch (error) {
        if (error.name === "AbortError") throw error;
        throw new Error("Can't reach the server. Check that it's running.");
    }
    if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error ?? "Can't reach the server. Check that it's running.");
    }
    return response;
}

export async function listDocuments() {
    const response = await request("/api/documents");
    return (await response.json()).documents;
}

export async function uploadDocument(file) {
    const body = new FormData();
    body.append("file", file);
    const response = await request("/api/documents", { method: "POST", body });
    return (await response.json()).document;
}

export async function deleteDocument(docId) {
    await request(`/api/documents/${encodeURIComponent(docId)}`, { method: "DELETE" });
}

// Sends a question and calls onEvent for each server-sent event until the answer ends.
export async function askQuestion({ question, history, docIds, signal, onEvent }) {
    const response = await request("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, history, docIds }),
        signal,
    });

    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "";
    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += value;
        const events = buffer.split("\n\n");
        buffer = events.pop();
        for (const raw of events) {
            const event = JSON.parse(raw.slice("data: ".length));
            if (event.type === "error") throw new Error(event.message);
            if (event.type === "done") return;
            onEvent(event);
        }
    }
    throw new Error("The connection closed before the answer finished.");
}
