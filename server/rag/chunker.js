const MAX_CHARS = 1000; // a chunk is never longer than this
const MIN_CHARS = 300; // a heading starts a new chunk only if the current one is at least this long
const OVERLAP_CHARS = 150; // text repeated between chunks, so nothing is lost at a cut

const MAX_HEADING_CHARS = 100;
const MARKDOWN_HEADING = /^#{1,6}\s+(.+)$/; // "## Skills"
const PAGE_HEADING = /^PAGE \d+\s*[—–-]/; // "PAGE 2 — Experience"
const NUMBERED_HEADING = /^\d+(?:\.\d+)*\.?\s+([A-Z].*[^.,;:])$/; // "3. Education"

// Returns the heading's title, or null if the line is ordinary text.
function getHeading(line) {
    const text = line.trim();
    if (text.length > MAX_HEADING_CHARS) return null;
    if (PAGE_HEADING.test(text)) return text;

    const match = text.match(MARKDOWN_HEADING) ?? text.match(NUMBERED_HEADING);
    return match ? match[1] : null;
}

// Picks where to cut a long line: after a sentence, else at a space, else at the limit.
function findCutPosition(line, limit) {
    const start = line.slice(0, limit);
    const earliest = limit / 3; // avoids very short pieces

    const sentenceEnd = Math.max(start.lastIndexOf(". "), start.lastIndexOf("? "), start.lastIndexOf("! "));
    if (sentenceEnd > earliest) return sentenceEnd + 1;

    const space = start.lastIndexOf(" ");
    if (space > earliest) return space;

    return limit;
}

function splitLongLine(line, limit) {
    const pieces = [];
    let rest = line;
    while (rest.length > limit) {
        const cut = findCutPosition(rest, limit);
        pieces.push(rest.slice(0, cut));
        rest = rest.slice(cut).trimStart();
    }
    if (rest) pieces.push(rest);
    return pieces;
}

// Returns the end of a chunk, starting at a whole line or word.
function getOverlap(text) {
    if (text.length <= OVERLAP_CHARS) return "";

    const ending = text.slice(-OVERLAP_CHARS);
    const separator = ending.includes("\n") ? "\n" : " ";
    const position = ending.indexOf(separator);
    return position === -1 ? "" : ending.slice(position + 1).trim();
}

// Splits text into chunks: [{ text, section }]
// It adds one line at a time to the current chunk, and starts a new chunk
// when the current one is full or a new section begins.
export function chunkDocument(text) {
    const chunks = [];
    let section = ""; // the latest heading
    let chunkText = "";
    let chunkSection = ""; // the heading the current chunk started under
    let hasNewText = false; // false while the chunk holds only overlap

    function finishChunk() {
        const finished = chunkText.trim();
        if (hasNewText && finished) {
            chunks.push({ text: finished, section: chunkSection });
        }
        chunkText = "";
        chunkSection = section;
        hasNewText = false;
        return finished;
    }

    for (const line of text.split("\n")) {
        const heading = getHeading(line);
        if (heading) {
            section = heading;
            if (chunkText.length >= MIN_CHARS) finishChunk();
            if (!hasNewText) chunkSection = section;
        }

        // The limit leaves room for the overlap and a line break.
        for (const piece of splitLongLine(line, MAX_CHARS - OVERLAP_CHARS - 1)) {
            const isFull = chunkText.length + piece.length + 1 > MAX_CHARS;
            if (isFull) chunkText = getOverlap(finishChunk());

            chunkText += chunkText ? `\n${piece}` : piece;
            hasNewText = true;
        }

        // Keep one blank line between paragraphs.
        const isBlank = line.trim() === "";
        if (isBlank && chunkText) chunkText = `${chunkText.trimEnd()}\n`;
    }

    finishChunk();
    return chunks;
}
