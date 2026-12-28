import { QdrantClient } from "@qdrant/js-client-rest";
import OpenAI from "openai";
import { createEmbedder } from "./embedder.js";
import { createGenerator } from "./generator.js";
import { createPipeline } from "./pipeline.js";
import { createVectorStore } from "./vectorStore.js";

// Connects the pipeline to OpenAI and Qdrant.
export function createRag(config) {
    const openai = new OpenAI({ apiKey: config.openai.apiKey });
    const qdrant = new QdrantClient({ url: config.qdrant.url, apiKey: config.qdrant.apiKey });
    const { embeddingModel, completionModel, dimensions } = config.openai;

    return createPipeline({
        embedder: createEmbedder({ openai, model: embeddingModel, dimensions }),
        store: createVectorStore({ qdrant, collection: config.qdrant.collection, dimensions }),
        generator: createGenerator({ openai, model: completionModel }),
        retrieval: config.retrieval,
    });
}
