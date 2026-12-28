import { tokenize } from "./tokenize.js";

const K1 = 1.2; // how quickly repeating a word stops adding to the score
const B = 0.75; // how strongly long chunks are penalised

// Keyword search: returns the topK chunks that best match the words in the query.
export function retrieveBM25(query, chunks, topK) {
    // The name and section are searched too, so "Afzal" finds every chunk of afzal.txt.
    const documents = chunks.map((chunk) => ({
        chunk,
        tokens: tokenize(`${chunk.name} ${chunk.section} ${chunk.text}`),
    }));

    // IDF: words that appear in few chunks count for more.
    const queryTerms = [...new Set(tokenize(query))];
    const termWeights = queryTerms.map((term) => {
        const documentFrequency = documents.filter((doc) => doc.tokens.includes(term)).length;
        const idfScore = Math.log(1 + (documents.length - documentFrequency + 0.5) / (documentFrequency + 0.5));
        return { term, idfScore };
    });

    const totalTokens = documents.reduce((sum, doc) => sum + doc.tokens.length, 0);
    const averageLength = totalTokens / documents.length;

    const scoredChunks = documents.map(({ chunk, tokens }) => {
        const lengthNormalization = 1 - B + B * (tokens.length / averageLength);
        let score = 0;
        for (const { term, idfScore } of termWeights) {
            const termFrequency = tokens.filter((token) => token === term).length;
            score += (idfScore * termFrequency * (K1 + 1)) / (termFrequency + K1 * lengthNormalization);
        }
        return { chunk, score };
    });

    return scoredChunks
        .filter(({ score }) => score > 0)
        .sort((first, second) => second.score - first.score)
        .slice(0, topK)
        .map(({ chunk }) => chunk);
}
