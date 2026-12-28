import assert from "node:assert/strict";
import test from "node:test";
import { chunkDocument } from "../rag/chunker.js";

test("merges small paragraphs into one chunk", () => {
    const chunks = chunkDocument("Name: Ada\n\nRole: Engineer\n\nCity: London");
    assert.equal(chunks.length, 1);
    assert.match(chunks[0].text, /Ada[\s\S]*Engineer[\s\S]*London/);
});

test("labels chunks with their section", () => {
    const body = "Some words about this topic. ".repeat(15);
    const chunks = chunkDocument(`# Skills\n${body}\n\n2. Work History\n${body}`);
    assert.deepEqual(chunks.map((chunk) => chunk.section), ["Skills", "Work History"]);
});

test("never exceeds the limit or loses text", () => {
    const words = Array.from({ length: 2000 }, (_, i) => `word${i}`);
    const inputs = [words.join(" "), words.join("\n"), words.join("\n\n"), words.join(". ")];
    for (const input of inputs) {
        const chunks = chunkDocument(input);
        assert.ok(chunks.every((chunk) => chunk.text.length <= 1000));
        const found = new Set(chunks.flatMap((chunk) => chunk.text.match(/word\d+/g)));
        assert.equal(words.filter((word) => !found.has(word)).length, 0);
    }
});

test("splits text that has no spaces", () => {
    const chunks = chunkDocument("x".repeat(5000));
    assert.ok(chunks.length >= 5);
    assert.ok(chunks.every((chunk) => chunk.text.length <= 1000));
});

test("repeats some text between neighbouring chunks", () => {
    const lines = Array.from({ length: 60 }, (_, i) => `Line number ${i} of the text`);
    const [first, second] = chunkDocument(lines.join("\n"));
    assert.ok(first.text.includes(second.text.split("\n")[0]));
});

test("returns nothing for blank text", () => {
    assert.deepEqual(chunkDocument(" \n\n "), []);
});
