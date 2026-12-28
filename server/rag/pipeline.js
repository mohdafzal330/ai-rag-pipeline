import path from "node:path";
import { v4 as randomId, v5 as idFromName } from "uuid";
import { HttpError } from "../errors.js";
import { chunkDocument } from "./chunker.js";
import { loadDocument } from "./loader.js";
import { createLock } from "./lock.js";
import { retrieveBM25 } from "./retrieveBM25.js";
import { reciprocalRankFusion } from "./rrf.js";

const ID_NAMESPACE = "5b0c9f0e-6c55-4f0e-9d0b-0f1f6f0c7a11"; // any fixed UUID; changing it changes every docId
const NO_MATCH = "I couldn't find anything about that in your documents.";

// Adds the file name and section above the chunk before embedding it, for example "afzal | Education".
// This way a chunk can be found by its subject even if its own text never mentions it.
function addLabel(fileName, chunk) {
    const title = path.parse(fileName).name;
    const label = chunk.section ? `${title} | ${chunk.section}` : title;
    return `${label}\n${chunk.text}`;
}

// The RAG pipeline: ingest() adds a document and ask() answers a question.
export function createPipeline({ embedder, store, generator, retrieval }) {
    const runInTurn = createLock();

    async function ingest({ name, buffer }) {
        // 1. Load the file and split it into chunks.
        const text = await loadDocument(name, buffer);
        const chunks = chunkDocument(text);

        // The same file name always gives the same ID, so uploading it again replaces it.
        const docId = idFromName(name, ID_NAMESPACE);

        return runInTurn(docId, async () => {
            // 2. Turn each chunk into a vector.
            const vectors = await embedder.embed(chunks.map((chunk) => addLabel(name, chunk)));

            // 3. Store the chunks with their vectors.
            const document = {
                docId,
                name,
                uploadedAt: new Date().toISOString(),
                chunkCount: chunks.length,
            };
            await replaceDocument(document, chunks, vectors);
            return document;
        });
    }

    // Stores the new version first and only then deletes the old one,
    // so a failed upload never loses the existing document.
    async function replaceDocument(document, chunks, vectors) {
        const version = randomId();
        const points = chunks.map((chunk, index) => ({
            id: randomId(),
            vector: vectors[index],
            payload: {
                ...document,
                version,
                chunkIndex: index,
                section: chunk.section,
                text: chunk.text,
            },
        }));

        try {
            await store.add(points);
        } catch (error) {
            await store.deleteVersion(document.docId, version).catch(() => {}); // remove a half-stored version
            throw error;
        }
        await store.deleteOtherVersions(document.docId, version);
    }

    async function searchByMeaning(question, docIds) {
        const [vector] = await embedder.embed([question]);
        return store.search(vector, { ...retrieval, docIds });
    }

    async function searchByKeywords(question, docIds) {
        const allChunks = await store.getChunks(docIds);
        return retrieveBM25(question, allChunks, retrieval.topK);
    }

    // Yields one "sources" event, then a "token" event for each piece of the answer.
    async function* ask({ question, history = [], docIds, signal }) {
        // 1. Make follow-up questions understandable on their own.
        let searchQuestion = question;
        if (history.length > 0) {
            searchQuestion = await generator.rewriteQuestion(question, history, signal);
        }

        // 2. Search by meaning and by keywords, then combine both lists.
        const [denseChunks, bm25Chunks] = await Promise.all([
            searchByMeaning(searchQuestion, docIds),
            searchByKeywords(searchQuestion, docIds),
        ]);
        const chunks = reciprocalRankFusion([denseChunks, bm25Chunks], retrieval.topK);

        yield { type: "sources", sources: chunks.map(toSource) };

        // 3. Write the answer from those chunks.
        if (chunks.length === 0) {
            yield { type: "token", text: NO_MATCH };
            return;
        }
        for await (const text of generator.streamAnswer({ question, history, chunks, signal })) {
            yield { type: "token", text };
        }
    }

    function listDocuments() {
        return store.listDocuments();
    }

    function deleteDocument(docId) {
        return runInTurn(docId, () => store.deleteDocument(docId));
    }

    return { ingest, ask, listDocuments, deleteDocument };
}

// Keeps only the fields the UI shows.
function toSource({ docId, name, section, text, chunkIndex }) {
    return { docId, name, section, text, chunkIndex };
}
