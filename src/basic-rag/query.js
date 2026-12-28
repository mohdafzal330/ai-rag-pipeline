import { createEmbeddings } from "./embeddingCreator.js";
import { retriveChunks } from "./retriveChunks.js";
import { buildContext } from "./buildContext.js";
import { generateResponse } from "./generateResponse.js";
import { retrieveBM25 } from "./retrieveBM25.js";
import { reciprocalRankFusion } from "./reciprocalRankFusion.js";

const query = "Who is Afzal Khan, Where he lives ?";

const [queryEmbedding] = await createEmbeddings([query], process.env.OPEN_AI_EMBEDDING_MODEL);

const denseRetrivedChunks = await retriveChunks(queryEmbedding, 10, "rag_documents"); // Dense search

const bm25Chunks = await retrieveBM25(query); // Sparse retrival using BM25 keyword search

const releventChunks = reciprocalRankFusion([denseRetrivedChunks, bm25Chunks], 10);

const context = buildContext(releventChunks);

const response = await generateResponse(query, context);

console.log("Response for the query:\n", response);
