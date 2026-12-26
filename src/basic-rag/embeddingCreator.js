
import OpenAI from "openai";
import dotenv from "dotenv";
dotenv.config();

const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
});

export const createEmbeddings = async (chunks, embeddingModel) => {
    const embeddings = await openai.embeddings.create({
        model: embeddingModel,
        input: chunks,
        dimensions: 1536, // Specify the desired embedding dimensions
        encoding_format: "float", // Specify the encoding format
    });
    return embeddings.data.map((item) => item.embedding);
};
