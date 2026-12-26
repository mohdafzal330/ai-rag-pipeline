import { QdrantClient } from "@qdrant/js-client-rest";
import dotenv from "dotenv";
dotenv.config();

const qdrantClient = new QdrantClient({
    url: process.env.QDRANT_CLOUD_URL,
    apiKey: process.env.QDRANT_API_KEY,
});

export const retriveChunks = async (queryEmbedding, topK, collection) => {
    const result = await qdrantClient.query(collection, {
        query: queryEmbedding,
        with_payload: true,
        limit: topK, // Number of similar chunks to retrieve
    });

    return result.points;
}