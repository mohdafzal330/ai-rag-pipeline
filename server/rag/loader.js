import path from "node:path";
import mammoth from "mammoth";
import { PDFParse } from "pdf-parse";
import { HttpError } from "../errors.js";

async function loadPdf(buffer) {
    const parser = new PDFParse({ data: new Uint8Array(buffer) });
    try {
        const { pages } = await parser.getText();
        return pages.map((page) => page.text).join("\n\n");
    } finally {
        await parser.destroy();
    }
}

async function loadDocx(buffer) {
    const { value } = await mammoth.extractRawText({ buffer });
    return value;
}

function loadText(buffer) {
    if (buffer.includes(0)) throw new Error("File contains binary data");
    return buffer.toString("utf-8");
}

const LOADERS = { ".txt": loadText, ".md": loadText, ".pdf": loadPdf, ".docx": loadDocx };

// Turns an uploaded file into plain text, based on its extension.
export async function loadDocument(name, buffer) {
    const extension = path.extname(name).toLowerCase();
    const load = LOADERS[extension];
    if (!load) {
        throw new HttpError(415, `Can't read ${extension || "this type of"} file. Use ${Object.keys(LOADERS).join(", ")}.`);
    }

    let text;
    try {
        text = await load(buffer);
    } catch (error) {
        console.error(`Could not parse ${extension} file:`, error.message);
        throw new HttpError(422, "This file couldn't be read. It may be damaged or password-protected.");
    }

    text = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trim();
    if (!text) {
        throw new HttpError(422, "No text found in this file. Scanned documents need OCR first.");
    }
    return text;
}
