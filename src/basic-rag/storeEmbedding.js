import { QdrantClient } from "@qdrant/js-client-rest";
import dotenv from "dotenv";
import { v4 as uuidv4 } from "uuid";
dotenv.config();

const qdrantClient = new QdrantClient({
    url: process.env.QDRANT_CLOUD_URL,
    apiKey: process.env.QDRANT_API_KEY,
});

const { exists } = await qdrantClient.collectionExists("afzal_resume_collection");
console.log(`Collection exists: ${exists}`);

if (!exists) {
    await qdrantClient.createCollection("afzal_resume_collection", {
        vectors: {
            size: 1536, // Specify the size of the embedding vectors
            distance: "Cosine", // Specify the distance metric (e.g., "Cosine", "Euclidean", etc.)
        },
    });
}

export const storeEmbeddings = async (chunks, embeddings, filePath) => {
    try {
        const points = chunks.map((chunk, index) => ({
            id: uuidv4(), // Unique ID for each chunk
            vector: embeddings[index], // Corresponding embedding vector
            payload: {
                text: chunk, // Store the original chunk text as payload
                source: filePath, // Store the source file path as payload
                paragraphIndex : index, // Store the paragraph index as payload
            },
        }));

        return await qdrantClient.upsert("afzal_resume_collection", {
            points: points,
        });
        
    } catch (error) {
        console.error("Error storing embeddings in Qdrant:", error);
        throw error;
    }
}