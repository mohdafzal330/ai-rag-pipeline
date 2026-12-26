import { OpenAI } from "openai";
import dotenv from "dotenv";
dotenv.config();

const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
});

export const generateResponse = async (query, context) => {
    const response = await openai.responses.create({
        model: process.env.OPEN_AI_COMPLETION_MODEL,
        instructions: "You are a helpful assistant. Use the provided context to answer the query. " +
        "Do not answer out of the context. Also give the source file name and paragraph index of the context used to answer the query.",
        input: 'Question: ' + query + '\n\nContext:\n' + context,
    });

    return response.output_text;
};