const UPSERT_BATCH = 100; // points sent to Qdrant in one request
const READ_PAGE = 250; // points read from Qdrant in one request

// Qdrant Cloud needs an index on every field used in a filter.
const INDEXED_FIELDS = { docId: "keyword", version: "keyword", chunkIndex: "integer" };

// Builds a filter condition meaning "this field equals this value".
function equals(field, value) {
    return { key: field, match: { value } };
}

function inDocuments(docIds) {
    return { key: "docId", match: { any: docIds } };
}

// Stores chunks in Qdrant. Each point holds a vector and this payload:
//   docId, name, version, uploadedAt, chunkCount, chunkIndex, section, text
// The document list is read from these payloads, so no second database is needed.
export function createVectorStore({ qdrant, collection, dimensions }) {
    let setup = null;

    async function createCollection() {
        const { exists } = await qdrant.collectionExists(collection);
        if (!exists) {
            await qdrant.createCollection(collection, {
                vectors: { size: dimensions, distance: "Cosine" },
            });
        }
        for (const [field, type] of Object.entries(INDEXED_FIELDS)) {
            await qdrant.createPayloadIndex(collection, { field_name: field, field_schema: type, wait: true });
        }
    }

    // Sets up the collection the first time it's needed. If that fails, the next call tries again.
    async function ensureCollection() {
        if (!setup) setup = createCollection();
        try {
            await setup;
        } catch (error) {
            setup = null;
            throw error;
        }
    }

    async function deleteWhere(filter) {
        await ensureCollection();
        await qdrant.delete(collection, { wait: true, filter });
    }

    async function add(points) {
        await ensureCollection();
        for (let i = 0; i < points.length; i += UPSERT_BATCH) {
            const batch = points.slice(i, i + UPSERT_BATCH);
            await qdrant.upsert(collection, { wait: true, points: batch });
        }
    }

    // Finds the chunks closest to the question's vector. Without docIds, it searches every document.
    async function search(vector, { topK, minScore, docIds }) {
        await ensureCollection();

        const { points } = await qdrant.query(collection, {
            query: vector,
            limit: topK,
            score_threshold: minScore,
            with_payload: true,
            filter: docIds ? { must: [inDocuments(docIds)] } : undefined,
        });
        return points.map((point) => point.payload);
    }

    // Reads the payload of every point that matches the filter, one page at a time.
    async function readAll(filter, fields) {
        await ensureCollection();
        const payloads = [];
        let offset;

        do {
            const page = await qdrant.scroll(collection, {
                filter,
                limit: READ_PAGE,
                offset,
                with_payload: fields,
            });
            payloads.push(...page.points.map((point) => point.payload));
            offset = page.next_page_offset;
        } while (offset);

        return payloads;
    }

    // Returns the chunks of the given documents, or of every document. Used by keyword search.
    async function getChunks(docIds) {
        const filter = docIds ? { must: [inDocuments(docIds)] } : undefined;
        return readAll(filter, ["docId", "name", "chunkIndex", "section", "text"]);
    }

    // Every document has exactly one chunk with index 0, so reading those lists each document once.
    async function listDocuments() {
        const filter = { must: [equals("chunkIndex", 0)] };
        const documents = await readAll(filter, ["docId", "name", "uploadedAt", "chunkCount"]);

        const newestFirst = (a, b) => b.uploadedAt.localeCompare(a.uploadedAt);
        return documents.sort(newestFirst);
    }

    async function deleteDocument(docId) {
        await deleteWhere({ must: [equals("docId", docId)] });
    }

    async function deleteVersion(docId, version) {
        await deleteWhere({ must: [equals("docId", docId), equals("version", version)] });
    }

    async function deleteOtherVersions(docId, version) {
        await deleteWhere({ must: [equals("docId", docId)], must_not: [equals("version", version)] });
    }

    return { add, search, getChunks, listDocuments, deleteDocument, deleteVersion, deleteOtherVersions };
}
