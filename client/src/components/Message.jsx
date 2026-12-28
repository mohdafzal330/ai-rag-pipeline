import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { getSourceNumber, linkCitations } from "../citations.js";

export default function Message({ message }) {
    if (message.role === "user") {
        return <div className="message user">{message.content}</div>;
    }
    return <Answer message={message} />;
}

function Answer({ message }) {
    const { content, sources, status, error } = message;
    const [openNumber, setOpenNumber] = useState(null); // the source being read, if any

    const { linkedText, cited } = linkCitations(content, sources.length);
    const citedSources = sources
        .map((source, index) => ({ ...source, number: index + 1 }))
        .filter((source) => cited.has(source.number));
    const openSource = citedSources.find((source) => source.number === openNumber);

    function toggleSource(number) {
        setOpenNumber(number === openNumber ? null : number);
    }

    // Shows citation links as small numbered buttons, and other links as usual.
    function renderLink({ href, children }) {
        const number = getSourceNumber(href);
        if (number === null) {
            return <a href={href} target="_blank" rel="noreferrer">{children}</a>;
        }
        return (
            <button type="button" className="cite" aria-label={`Source ${number}`} onClick={() => toggleSource(number)}>
                {number}
            </button>
        );
    }

    return (
        <div className="message assistant" aria-busy={status === "pending"}>
            {status === "pending" && !content && <p className="muted">Searching your documents…</p>}
            <ReactMarkdown components={{ a: renderLink }}>{linkedText}</ReactMarkdown>
            {status === "stopped" && <p className="muted">Stopped.</p>}
            {status === "failed" && <p className="error" role="alert">{error}</p>}

            {status !== "pending" && citedSources.length > 0 && (
                <SourceList sources={citedSources} openNumber={openNumber} onToggle={toggleSource} />
            )}
            {openSource && <Passage key={openSource.number} source={openSource} />}
        </div>
    );
}

function SourceList({ sources, openNumber, onToggle }) {
    return (
        <div className="sources">
            {sources.map(({ number, name, section }) => (
                <button
                    key={number}
                    type="button"
                    className="source"
                    aria-expanded={number === openNumber}
                    onClick={() => onToggle(number)}
                >
                    <b>{number}</b> {name}{section && `, ${section}`}
                </button>
            ))}
        </div>
    );
}

// The original text behind a citation. Scrolls into view when opened.
function Passage({ source }) {
    const ref = useRef(null);

    useEffect(() => {
        ref.current.scrollIntoView({ block: "nearest" });
    }, []);

    return (
        <figure className="passage" ref={ref}>
            <figcaption>{source.name}, chunk {source.chunkIndex + 1}, match {source.score.toFixed(2)}</figcaption>
            <blockquote>{source.text}</blockquote>
        </figure>
    );
}
