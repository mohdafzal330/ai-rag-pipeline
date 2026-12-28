import { Router } from "express";
import { HttpError } from "../errors.js";

const MAX_QUESTION_CHARS = 2000;
const MAX_HISTORY = 6; // earlier messages sent to the model

function isMessage(message) {
    const hasValidRole = message?.role === "user" || message?.role === "assistant";
    return hasValidRole && typeof message.content === "string";
}

function isListOfIds(value) {
    return Array.isArray(value) && value.length > 0 && value.every((id) => typeof id === "string");
}

// Checks the request body and returns a clean version of it.
function parseBody(body) {
    const { question, history = [], docIds } = body ?? {};

    if (typeof question !== "string" || !question.trim()) {
        throw new HttpError(400, "Type a question first.");
    }
    if (question.length > MAX_QUESTION_CHARS) {
        throw new HttpError(400, `Keep questions under ${MAX_QUESTION_CHARS} characters.`);
    }
    if (!Array.isArray(history) || !history.every(isMessage)) {
        throw new HttpError(400, "The conversation history is not valid.");
    }
    if (docIds !== undefined && !isListOfIds(docIds)) {
        throw new HttpError(400, "Select at least one document to search.");
    }

    return {
        question: question.trim(),
        history: history.slice(-MAX_HISTORY).map(({ role, content }) => ({ role, content })),
        docIds,
    };
}

export function chatRouter(rag) {
    const router = Router();

    // The answer is streamed as "server-sent events": the connection stays open
    // and each line is one event: "sources", "token" (many), then "done" or "error".
    router.post("/", async (req, res) => {
        const request = parseBody(req.body);

        // Stop the OpenAI request if the user presses Stop or closes the page.
        const abort = new AbortController();
        res.on("close", () => abort.abort());

        res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
        res.flushHeaders();

        function send(event) {
            res.write(`data: ${JSON.stringify(event)}\n\n`);
        }

        try {
            for await (const event of rag.ask({ ...request, signal: abort.signal })) {
                send(event);
            }
            send({ type: "done" });
        } catch (error) {
            if (abort.signal.aborted) return; // nobody is listening any more
            console.error("Chat failed:", error);
            send({ type: "error", message: "The answer couldn't be completed. Check the server log, then try again." });
        }
        res.end();
    });

    return router;
}
