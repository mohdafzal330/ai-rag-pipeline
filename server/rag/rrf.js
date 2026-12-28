const C = 60; // the usual RRF constant: softens the gap between neighbouring ranks

// Combines several ranked lists of chunks into one.
// A chunk scores 1 / (C + rank) in each list, so chunks found by both searches rise to the top.
export function reciprocalRankFusion(rankedLists, topK) {
    const results = new Map(); // key -> { chunk, score }

    for (const chunks of rankedLists) {
        chunks.forEach((chunk, index) => {
            const key = `${chunk.docId}#${chunk.chunkIndex}`;
            const rank = index + 1;
            const result = results.get(key) ?? { chunk, score: 0 };
            result.score += 1 / (C + rank);
            results.set(key, result);
        });
    }

    return [...results.values()]
        .sort((first, second) => second.score - first.score)
        .slice(0, topK)
        .map(({ chunk }) => chunk);
}
