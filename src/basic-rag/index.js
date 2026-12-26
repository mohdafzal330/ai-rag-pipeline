import { chunkDocument } from "./chunkDocument.js";
import { getDocs } from "./documentLoader.js";
import {createEmbeddings} from "./embeddingCreator.js";
import { storeEmbeddings } from "./storeEmbedding.js";
import dotenv from "dotenv";
dotenv.config();

const filePath = "./src/docs/afzal.txt";

const data = await getDocs(filePath);

const chunks = await chunkDocument(data);

const embeddings = await createEmbeddings(chunks, process.env.OPEN_AI_EMBEDDING_MODEL);

const result = await storeEmbeddings(chunks, embeddings, filePath);

console.log(result);
