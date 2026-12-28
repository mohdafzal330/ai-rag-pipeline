import { useRef, useState } from "react";
import { askQuestion } from "./api.js";

// A message looks like this:
//   { id, role: "user", content }
//   { id, role: "assistant", content, sources, status, error }
// where status is "pending", "done", "stopped" or "failed".

// Returns the earlier questions that were fully answered, with their answers.
// Failed or stopped ones are left out so they don't confuse follow-up questions.
function getHistory(messages) {
    const history = [];
    for (let i = 0; i < messages.length; i += 2) {
        const question = messages[i];
        const answer = messages[i + 1];
        if (answer.status === "done") {
            history.push({ role: "user", content: question.content });
            history.push({ role: "assistant", content: answer.content });
        }
    }
    return history;
}

// Holds the conversation and talks to the API.
export function useChat() {
    const [messages, setMessages] = useState([]);
    const [busy, setBusy] = useState(false);
    const abortRef = useRef(null);

    // `change` receives the answer being written and returns the fields to update.
    function updateAnswer(change) {
        setMessages((current) => {
            const answer = current.at(-1);
            return [...current.slice(0, -1), { ...answer, ...change(answer) }];
        });
    }

    function handleEvent(event) {
        if (event.type === "sources") {
            updateAnswer(() => ({ sources: event.sources }));
        } else if (event.type === "token") {
            updateAnswer((answer) => ({ content: answer.content + event.text }));
        }
    }

    async function ask(question, docIds) {
        const history = getHistory(messages);
        const abort = new AbortController();
        abortRef.current = abort;

        setBusy(true);
        setMessages((current) => [
            ...current,
            { id: crypto.randomUUID(), role: "user", content: question },
            { id: crypto.randomUUID(), role: "assistant", content: "", sources: [], status: "pending" },
        ]);

        try {
            await askQuestion({ question, history, docIds, signal: abort.signal, onEvent: handleEvent });
            updateAnswer(() => ({ status: "done" }));
        } catch (error) {
            if (abort.signal.aborted) {
                updateAnswer(() => ({ status: "stopped" }));
            } else {
                updateAnswer(() => ({ status: "failed", error: error.message }));
            }
        } finally {
            setBusy(false);
        }
    }

    function stop() {
        abortRef.current?.abort();
    }

    function clear() {
        setMessages([]);
    }

    return { messages, busy, ask, stop, clear };
}
