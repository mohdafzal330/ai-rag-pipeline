import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { createApp } from "../app.js";
import { createPipeline } from "../rag/pipeline.js";

// In-memory stand-ins for OpenAI and Qdrant.
let points;
let failNextAdd;
let rewrites;
const store = {
    async add(added) {
        points.push(...added);
        if (failNextAdd) {
            failNextAdd = false;
            throw new Error("storage failed");
        }
    },
    async search(vector, { topK, docIds }) {
        return points
            .filter(({ payload }) => !docIds || docIds.includes(payload.docId))
            .slice(0, topK)
            .map(({ payload }) => payload);
    },
    getChunks: async (docIds) => points.map((p) => p.payload).filter((chunk) => !docIds || docIds.includes(chunk.docId)),
    listDocuments: async () => points.filter((p) => p.payload.chunkIndex === 0).map((p) => p.payload),
    async deleteDocument(docId) {
        points = points.filter((p) => p.payload.docId !== docId);
    },
    async deleteVersion(docId, version) {
        points = points.filter((p) => p.payload.version !== version);
    },
    async deleteOtherVersions(docId, version) {
        points = points.filter((p) => p.payload.docId !== docId || p.payload.version === version);
    },
};
const generator = {
    async rewriteQuestion(question) {
        rewrites += 1;
        return question;
    },
    async *streamAnswer({ question, chunks }) {
        if (question === "break") throw new Error("model failed");
        yield "From ";
        yield `${chunks[0].name} [1]`;
    },
};
const embedder = { embed: async (texts) => texts.map(() => [0]) };

let server;
let api;
before(async () => {
    const app = createApp(createPipeline({ embedder, store, generator, retrieval: { topK: 8, minScore: 0 } }));
    await new Promise((resolve) => {
        server = app.listen(0, "127.0.0.1", resolve);
    });
    api = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => server.close());
beforeEach(() => {
    points = [];
    failNextAdd = false;
    rewrites = 0;
});

function upload(name, content) {
    const body = new FormData();
    body.append("file", new Blob([content]), name);
    return fetch(`${api}/documents`, { method: "POST", body });
}
async function ask(body) {
    const response = await fetch(`${api}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });
    if (!response.ok) return { status: response.status };
    const events = (await response.text()).trim().split("\n\n").map((line) => JSON.parse(line.slice(6)));
    return { status: response.status, events };
}
const list = async () => (await (await fetch(`${api}/documents`)).json()).documents;

test("uploads, lists and deletes a document", async () => {
    const response = await upload("résumé.txt", "Ada is an engineer.");
    assert.equal(response.status, 201);
    const [doc] = await list();
    assert.equal(doc.name, "résumé.txt");
    assert.equal((await fetch(`${api}/documents/${doc.docId}`, { method: "DELETE" })).status, 204);
    assert.deepEqual(await list(), []);
});

test("replaces a document with the same name", async () => {
    await upload("a.txt", "old text");
    await upload("a.txt", "new text");
    assert.deepEqual(points.map((p) => p.payload.text), ["new text"]);
});

test("keeps one version when the same name is uploaded twice at once", async () => {
    await Promise.all([upload("a.txt", "one"), upload("a.txt", "two")]);
    assert.equal(points.length, 1);
});

test("keeps the old version when storing the new one fails", async () => {
    await upload("a.txt", "old text");
    failNextAdd = true;
    assert.equal((await upload("a.txt", "new text")).status, 500);
    assert.deepEqual(points.map((p) => p.payload.text), ["old text"]);
});

test("rejects files it can't use", async () => {
    assert.equal((await upload("a.exe", "x")).status, 415);
    assert.equal((await upload("a.txt", "  ")).status, 422);
    assert.equal((await upload("a.txt", "a\0b")).status, 422);
    assert.equal((await upload("a.pdf", "not a pdf")).status, 422);
    assert.equal((await upload("a.docx", "not a docx")).status, 422);
    assert.equal((await upload("a.txt", "x".repeat(10 * 1024 * 1024 + 1))).status, 413);
});

test("streams sources, then the answer", async () => {
    await upload("a.txt", "Ada is an engineer.");
    const { events } = await ask({ question: "Who is Ada?" });
    assert.deepEqual(events.map((event) => event.type), ["sources", "token", "token", "done"]);
    assert.equal(events[0].sources[0].text, "Ada is an engineer.");
});

test("searches only the selected documents", async () => {
    await upload("a.txt", "Ada");
    const { document } = await (await upload("b.txt", "Bob")).json();
    const { events } = await ask({ question: "Who?", docIds: [document.docId] });
    assert.deepEqual(events[0].sources.map((source) => source.name), ["b.txt"]);
});

test("rewrites follow-up questions only", async () => {
    await upload("a.txt", "Ada");
    await ask({ question: "Who?" });
    assert.equal(rewrites, 0);
    await ask({ question: "And then?", history: [{ role: "user", content: "Who?" }, { role: "assistant", content: "Ada" }] });
    assert.equal(rewrites, 1);
});

test("says so when nothing matches", async () => {
    const { events } = await ask({ question: "Who?" });
    assert.match(events[1].text, /couldn't find/);
});

test("reports a failure during the answer", async () => {
    await upload("a.txt", "Ada");
    const { events } = await ask({ question: "break" });
    assert.equal(events.at(-1).type, "error");
});

test("rejects invalid questions", async () => {
    for (const body of [{}, { question: " " }, { question: "x".repeat(2001) }, { question: "a", docIds: [] },
        { question: "a", history: [{ role: "system", content: "x" }] }]) {
        assert.equal((await ask(body)).status, 400);
    }
});
