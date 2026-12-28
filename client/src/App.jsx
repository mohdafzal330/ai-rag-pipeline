import { useEffect, useState } from "react";
import { deleteDocument, listDocuments, uploadDocument } from "./api.js";
import Chat from "./components/Chat.jsx";
import DocumentPanel from "./components/DocumentPanel.jsx";

export default function App() {
    const [documents, setDocuments] = useState([]);
    const [status, setStatus] = useState("loading"); // loading | ready | failed
    const [excluded, setExcluded] = useState(new Set()); // docIds left out of the search
    const [uploading, setUploading] = useState(null);
    const [errors, setErrors] = useState([]);

    async function refresh() {
        try {
            setDocuments(await listDocuments());
            setStatus("ready");
        } catch (error) {
            setStatus("failed");
            setErrors([error.message]);
        }
    }

    useEffect(() => {
        refresh();
    }, []);

    async function handleUpload(files) {
        const failures = [];
        setErrors([]);
        for (const file of files) {
            setUploading(file.name);
            try {
                const added = await uploadDocument(file);
                setDocuments((current) => [added, ...current.filter((doc) => doc.docId !== added.docId)]);
            } catch (error) {
                failures.push(`${file.name}: ${error.message}`);
            }
        }
        setUploading(null);
        setErrors(failures);
    }

    async function handleDelete(doc) {
        if (!window.confirm(`Remove "${doc.name}" from the index? Your original file isn't affected.`)) return;
        setErrors([]);
        try {
            await deleteDocument(doc.docId);
            setDocuments((current) => current.filter((item) => item.docId !== doc.docId));
        } catch (error) {
            setErrors([`${doc.name}: ${error.message}`]);
        }
    }

    function handleToggle(docId) {
        setExcluded((current) => {
            const next = new Set(current);
            if (!next.delete(docId)) next.add(docId);
            return next;
        });
    }

    const selectedIds = documents.map((doc) => doc.docId).filter((id) => !excluded.has(id));

    return (
        <div className="app">
            <DocumentPanel
                documents={documents}
                status={status}
                excluded={excluded}
                uploading={uploading}
                errors={errors}
                onUpload={handleUpload}
                onDelete={handleDelete}
                onToggle={handleToggle}
                onRetry={refresh}
            />
            <Chat selectedIds={selectedIds} documentCount={documents.length} />
        </div>
    );
}
