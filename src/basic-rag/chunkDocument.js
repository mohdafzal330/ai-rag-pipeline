
export async function chunkDocument(text) {
    const chunks = text.trim().split("\n\n").filter(chunk => chunk.length > 0); // Split by double newlines for paragraphs
    return chunks;
}
