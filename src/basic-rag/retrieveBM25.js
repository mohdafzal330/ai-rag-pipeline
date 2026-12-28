import { chunkDocument } from "./chunkDocument.js";
import { getDocs } from "./documentLoader.js";
import { DOCUMENTS_PATHS } from "./config.js";
import { tokenize } from "./tokenize.js";

export const retrieveBM25 = async (query) => {
    const documents = []; // chunks with payload for BM-25
    
    // lod documents and build chunks-documents for bm25
    for(const path of DOCUMENTS_PATHS) {
        const data = await getDocs(path);
        const chunks = await chunkDocument(data);
        let index = 0;
        for(const chunk of chunks) {
            documents.push({
                payload: {
                    text: chunk,
                    filePath: path,
                    paragraphIndex: index++
                },
                tokens: tokenize(chunk)
            });
        }
    }

    // Tokenize query & deduplicate
    const queryTerms = [...new Set(tokenize(query))];
    

    // calculate IDF score
    const N = documents.length;
    const termWeights = queryTerms.map(term => {
        const documentFrequency = documents.filter(doc => doc.tokens.includes(term)).length;
        const idfScore = Math.log(1 + (N - documentFrequency + 0.5) / (documentFrequency + 0.5));
        return {
            term,
            idfScore
        }
    })


    // for each chunk - Length normalization + BM25 score
    let k1 = 1.2;
    let b = 0.75;
    const totalTokens = documents.reduce((sum, doc) => doc.tokens.length + sum, 0);
    const avgdl = totalTokens / documents.length;

    const chunkScores = documents.map(({payload, tokens}) => {
        let score = 0;
        for(const {term, idfScore} of termWeights) {
            const termFrequency = tokens.filter(token => token === term).length;
            const d = tokens.length;
            const lengthNormalization = (1 - b + b * (d / avgdl));
            score += idfScore * (termFrequency * (k1 + 1)) / (termFrequency + k1 * lengthNormalization);
        }
        return {payload, score};
    });

    return chunkScores
            .filter(chunkScore => chunkScore.score > 0)
            .sort((firstScore, secondScore) => secondScore.score - firstScore.score)
            .slice(0, 5);
}