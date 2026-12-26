import { createEmbeddings } from "./embeddingCreator.js";
import { retriveChunks } from "./retriveChunks.js";
import { buildContext } from "./buildContext.js";
import { generateResponse } from "./generateResponse.js";

const query = "What all companies has Afzal worked for and what were his responsibilities in each company?";


const [queryEmbedding] = await createEmbeddings([query], process.env.OPEN_AI_EMBEDDING_MODEL);

const releventChunks = await retriveChunks(queryEmbedding, 8, "afzal_resume_collection");

const context = await buildContext(releventChunks);

const response = await generateResponse(query, context);

console.log("Response for the query:\n", response);
