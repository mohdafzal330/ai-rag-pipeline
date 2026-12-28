// Usage: npm run ingest -- path/to/file.txt [more files]
import { readFile } from "node:fs/promises";
import path from "node:path";
import { loadConfig } from "../config.js";
import { createRag } from "../rag/index.js";

const files = process.argv.slice(2);
if (files.length === 0) {
    console.error("Usage: npm run ingest -- path/to/file.txt [more files]");
    process.exit(1);
}

const rag = createRag(loadConfig());
for (const file of files) {
    const { name, chunkCount } = await rag.ingest({ name: path.basename(file), buffer: await readFile(file) });
    console.log(`${name}: ${chunkCount} chunks indexed`);
}
