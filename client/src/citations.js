const CITATION = /\[(\d+(?:\s*,\s*\d+)*)\](?!\()/g; // "[2]" or "[1, 3]", but not a Markdown link

// Turns citations into Markdown links: "[2]" becomes "[2](#source-2)".
// Also returns the numbers of the sources that were cited.
export function linkCitations(text, sourceCount) {
    const cited = new Set();

    const linkedText = text.replace(CITATION, (original, list) => {
        const numbers = list.split(",").map(Number);
        const allExist = numbers.every((number) => number >= 1 && number <= sourceCount);
        if (!allExist) return original;

        numbers.forEach((number) => cited.add(number));
        return numbers.map((number) => `[${number}](#source-${number})`).join("");
    });

    return { linkedText, cited };
}

// "#source-2" -> 2. Returns null for ordinary links.
export function getSourceNumber(href) {
    const match = href?.match(/^#source-(\d+)$/);
    return match ? Number(match[1]) : null;
}
