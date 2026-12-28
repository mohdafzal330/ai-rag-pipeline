const BATCH_SIZE = 100; // texts sent to OpenAI in one request
const PARALLEL_REQUESTS = 4; // requests running at the same time

// splitIntoGroups([1, 2, 3, 4, 5], 2) -> [[1, 2], [3, 4], [5]]
function splitIntoGroups(items, size) {
    const groups = [];
    for (let i = 0; i < items.length; i += size) {
        groups.push(items.slice(i, i + size));
    }
    return groups;
}

export function createEmbedder({ openai, model, dimensions }) {
    async function embedBatch(texts) {
        const response = await openai.embeddings.create({
            model,
            input: texts,
            dimensions,
            encoding_format: "float",
        });
        return response.data.map((item) => item.embedding);
    }

    // Returns one vector per text, in the same order.
    async function embed(texts) {
        const batches = splitIntoGroups(texts, BATCH_SIZE);
        const vectors = [];

        for (const group of splitIntoGroups(batches, PARALLEL_REQUESTS)) {
            const results = await Promise.all(group.map(embedBatch));
            vectors.push(...results.flat());
        }
        return vectors;
    }

    return { embed };
}
