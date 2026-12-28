import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)), quiet: true });

const REQUIRED = [
    "QDRANT_API_KEY",
    "QDRANT_CLOUD_URL",
    "OPENAI_API_KEY",
    "OPEN_AI_EMBEDDING_MODEL",
    "OPEN_AI_COMPLETION_MODEL",
];

export function loadConfig(env = process.env) {
    const missing = REQUIRED.filter((name) => !env[name]);
    if (missing.length > 0) {
        throw new Error(`Missing environment variables: ${missing.join(", ")}. See .env.example.`);
    }

    return {
        port: Number(env.PORT ?? 3001),
        qdrant: {
            url: env.QDRANT_CLOUD_URL,
            apiKey: env.QDRANT_API_KEY,
            collection: env.QDRANT_COLLECTION ?? "rag_documents",
        },
        openai: {
            apiKey: env.OPENAI_API_KEY,
            embeddingModel: env.OPEN_AI_EMBEDDING_MODEL,
            completionModel: env.OPEN_AI_COMPLETION_MODEL,
            dimensions: 1536,
        },
        retrieval: {
            topK: Number(env.TOP_K ?? 8),
            minScore: Number(env.MIN_SCORE ?? 0.15),
        },
    };
}
