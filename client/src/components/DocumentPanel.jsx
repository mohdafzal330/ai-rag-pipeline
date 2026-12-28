import { useRef, useState } from "react";

const ACCEPTED = ".txt,.md,.pdf,.docx";

export default function DocumentPanel({
    documents, status, excluded, uploading, errors, onUpload, onDelete, onToggle, onRetry,
}) {
    const inputRef = useRef(null);
    const [dragging, setDragging] = useState(false);

    function handleDrop(event) {
        event.preventDefault();
        setDragging(false);
        const files = [...event.dataTransfer.files];
        if (!uploading && files.length > 0) onUpload(files);
    }

    function handlePick(event) {
        const files = [...event.target.files];
        event.target.value = ""; // lets the same file be picked again
        if (files.length > 0) onUpload(files);
    }

    return (
        <aside className="panel">
            <h1>Documents</h1>

            <button
                type="button"
                className={dragging ? "dropzone dragging" : "dropzone"}
                disabled={Boolean(uploading)}
                onClick={() => inputRef.current.click()}
                onDragOver={(event) => {
                    event.preventDefault();
                    setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
            >
                <strong>{uploading ? `Indexing ${uploading}…` : "Add documents"}</strong>
                <span>{uploading ? "Large files can take a minute" : "Drop files here or browse. PDF, DOCX, TXT or MD, up to 10 MB"}</span>
            </button>
            <input ref={inputRef} type="file" accept={ACCEPTED} multiple hidden onChange={handlePick} />

            <div role="alert">
                {errors.map((error) => <p key={error} className="error">{error}</p>)}
            </div>

            {status === "loading" && <p className="muted">Loading documents…</p>}
            {status === "failed" && <button type="button" className="secondary" onClick={onRetry}>Try again</button>}
            {status === "ready" && documents.length === 0 && <p className="muted">Nothing indexed yet.</p>}

            {documents.length > 0 && (
                <>
                    <p className="muted hint">Ticked documents are searched.</p>
                    <ul className="documents">
                        {documents.map((doc) => (
                            <li key={doc.docId}>
                                <label>
                                    <input type="checkbox" checked={!excluded.has(doc.docId)} onChange={() => onToggle(doc.docId)} />
                                    <span className="doc-text">
                                        <span className="doc-name" title={doc.name}>{doc.name}</span>
                                        <span className="muted">
                                            {doc.chunkCount} {doc.chunkCount === 1 ? "chunk" : "chunks"}, added {new Date(doc.uploadedAt).toLocaleDateString()}
                                        </span>
                                    </span>
                                </label>
                                <button type="button" className="remove" aria-label={`Remove ${doc.name}`} onClick={() => onDelete(doc)}>
                                    Remove
                                </button>
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </aside>
    );
}
