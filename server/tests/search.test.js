import assert from "node:assert/strict";
import test from "node:test";
import { retrieveBM25 } from "../rag/retrieveBM25.js";
import { reciprocalRankFusion } from "../rag/rrf.js";
import { tokenize } from "../rag/tokenize.js";

const chunk = (chunkIndex, text) => ({ docId: "doc", name: "a.txt", section: "", chunkIndex, text });
const indexes = (chunks) => chunks.map((item) => item.chunkIndex);

test("tokenizer matches word forms and keeps C#", () => {
    assert.deepEqual(tokenize("services"), tokenize("service"));
    assert.deepEqual(tokenize("experiences"), tokenize("experience"));
    assert.deepEqual(tokenize("managed"), tokenize("manage"));
    assert.deepEqual(tokenize("Who knows C#?"), ["know", "c#"]);
});

test("BM25 prefers short chunks over long ones for the same word", () => {
    const chunks = [chunk(0, `snyk ${"filler ".repeat(200)}`), chunk(1, "uses snyk"), chunk(2, "nothing here")];
    assert.deepEqual(indexes(retrieveBM25("snyk", chunks, 5)), [1, 0]);
});

test("BM25 counts repeated words", () => {
    const chunks = [chunk(0, "azure cloud cloud cloud"), chunk(1, "azure azure azure cloud")];
    assert.deepEqual(indexes(retrieveBM25("azure", chunks, 5)), [1, 0]);
});

test("BM25 returns nothing when there is nothing to match", () => {
    assert.deepEqual(retrieveBM25("snyk", [], 5), []);
    assert.deepEqual(retrieveBM25("who is he?", [chunk(0, "text")], 5), []);
});

test("RRF ranks a chunk found by both searches first, without repeating it", () => {
    const [a, b, c] = [chunk(0, "a"), chunk(1, "b"), chunk(2, "c")];
    assert.deepEqual(indexes(reciprocalRankFusion([[a, b], [c, b]], 8)), [1, 0, 2]);
    assert.equal(reciprocalRankFusion([[a, b], [c]], 2).length, 2);
});
