import { useEffect, useRef, useState } from "react";
import { useChat } from "../useChat.js";
import Message from "./Message.jsx";

const NEAR_BOTTOM_PX = 60;

function getPlaceholder(documentCount, selectedCount) {
    if (documentCount === 0) return "Add a document to start asking questions";
    if (selectedCount === 0) return "Tick at least one document to search";
    return "Ask a question about your documents";
}

export default function Chat({ selectedIds, documentCount }) {
    const { messages, busy, ask, stop, clear } = useChat();
    const [draft, setDraft] = useState("");
    const logRef = useRef(null);
    const autoScrollRef = useRef(true); // turned off while the reader has scrolled up

    useEffect(() => {
        const log = logRef.current;
        if (autoScrollRef.current) log.scrollTop = log.scrollHeight;
    }, [messages]);

    const question = draft.trim();
    const canAsk = !busy && question !== "" && selectedIds.length > 0;

    function handleSubmit(event) {
        event.preventDefault();
        if (!canAsk) return;
        autoScrollRef.current = true;
        setDraft("");
        ask(question, selectedIds);
    }

    // Enter sends the question; Shift+Enter adds a new line.
    function handleKeyDown(event) {
        const isTypingCharacter = event.nativeEvent.isComposing; // e.g. choosing a Japanese character
        if (event.key === "Enter" && !event.shiftKey && !isTypingCharacter) handleSubmit(event);
    }

    function handleScroll(event) {
        const log = event.currentTarget;
        const distanceFromBottom = log.scrollHeight - log.scrollTop - log.clientHeight;
        autoScrollRef.current = distanceFromBottom < NEAR_BOTTOM_PX;
    }

    return (
        <main className="chat">
            <div className="log" ref={logRef} onScroll={handleScroll}>
                {messages.length === 0 && (
                    <div className="empty">
                        <h2>Ask your documents</h2>
                        <p>Answers come only from the files you add, with numbered sources you can open and check.</p>
                    </div>
                )}
                {messages.map((message) => <Message key={message.id} message={message} />)}
            </div>

            <form className="composer" onSubmit={handleSubmit}>
                <textarea
                    aria-label="Your question"
                    rows={2}
                    maxLength={2000}
                    value={draft}
                    placeholder={getPlaceholder(documentCount, selectedIds.length)}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={handleKeyDown}
                />
                {messages.length > 0 && !busy && (
                    <button type="button" className="secondary" onClick={clear}>Clear</button>
                )}
                {busy && <button type="button" onClick={stop}>Stop</button>}
                {!busy && <button type="submit" disabled={!canAsk}>Ask</button>}
            </form>
        </main>
    );
}
