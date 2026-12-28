# AI RAG Pipeline

Upload your documents and ask questions about them in plain English. Answers come from your files, with numbered sources you can click to read the original passage.

This is a full-stack RAG (retrieval-augmented generation) app. For each question, it finds the most relevant parts of your documents and gives them to an AI model to write the answer. The retrieval steps, including chunking, BM25 and rank fusion, are written from scratch in plain JavaScript, without a RAG framework.

**Built with:** Node.js, Express, React, OpenAI and Qdrant

## What it can do

- **Read PDF, DOCX, TXT and MD files** up to 10 MB each
- **Search by meaning and by keywords**, then combine both results
- **Show its sources**, so you can check each answer against the original text
- **Understand follow-up questions**, such as "What did he do there?"
- **Search only the documents you tick**
- **Stream answers** as they are written, with a Stop button
- **Say when the answer isn't in your documents** instead of guessing
- **Replace a document** when you upload a file with the same name

## Setup

You need:

- [Node.js](https://nodejs.org) 22.12 or later
- An [OpenAI API key](https://platform.openai.com/api-keys)
- A [Qdrant Cloud](https://cloud.qdrant.io) cluster, with its URL and API key

**1. Get the code and install the packages**

```bash
git clone https://github.com/mohdafzal330/ai-rag-pipeline.git
cd ai-rag-pipeline
npm install
```

**2. Add your keys**

```bash
cp .env.example .env
```

Open `.env` and fill in your values. Never commit this file.

| Variable | Required | What it is |
|---|---|---|
| `QDRANT_API_KEY` | Yes | Your Qdrant API key |
| `QDRANT_CLOUD_URL` | Yes | Your Qdrant cluster URL |
| `OPENAI_API_KEY` | Yes | Your OpenAI API key |
| `OPEN_AI_EMBEDDING_MODEL` | Yes | Turns text into vectors, e.g. `text-embedding-3-small` |
| `OPEN_AI_COMPLETION_MODEL` | Yes | Writes the answers, e.g. `gpt-4o` |
| `QDRANT_COLLECTION` | No | Where chunks are stored. Default: `rag_app` |
| `PORT` | No | API port. Default: `3001` |
| `TOP_K` | No | Number of chunks given to the model. Default: `8` |
| `MIN_SCORE` | No | Lowest similarity accepted by the search by meaning. Default: `0.15` |

**3. Start the app**

```bash
npm run dev
```

Open http://localhost:5173, add a document and ask a question. The Qdrant collection is created for you. There are two text files in `sample-docs/` to try.

## Commands

Run these from the main project folder.

| Command | What it does |
|---|---|
| `npm run dev` | Starts the API and the UI, and reloads when you change the code |
| `npm test` | Runs the tests. They don't call OpenAI or Qdrant, so they cost nothing |
| `npm run build` | Builds the UI for production |
| `npm start` | Serves the API and the built UI on http://localhost:3001 |
| `npm run ingest -- file1.pdf file2.txt` | Adds documents from the command line |

## How it works

### Adding a document

```
file → extract text → split into chunks → create embeddings → store in Qdrant
```

1. **Extract text** from the file.
2. **Split it into chunks** of up to 1,000 characters. Small paragraphs are merged, and each chunk remembers its section heading.
3. **Create an embedding** for each chunk: a list of numbers that represents its meaning. The file name and section are included, so a chunk can be found by its subject even if its own text doesn't mention it.
4. **Store** the chunks and embeddings in Qdrant.

### Asking a question

```
                    ┌→ search by meaning (Qdrant) ─┐
question → rewrite ─┤                              ├→ combine (RRF) → write answer
                    └→ search by keywords (BM25) ──┘
```

1. **Rewrite follow-ups.** "What did he do there?" becomes a full question that can be searched on its own.
2. **Search in two ways:**
   - **By meaning (dense search)** finds related text even when the words are different.
   - **By keywords (BM25)** finds exact terms, such as a product name or "C#".
3. **Combine both lists** with reciprocal rank fusion (RRF). Chunks found by both searches move to the top.
4. **Write the answer.** The best chunks go to the model, which is told to use only those sources and cite them.

## Project structure

```
client/                React UI
sample-docs/           Example documents
server/
├── index.js           Starts the server
├── app.js             Express app and error handling
├── config.js          Reads .env
├── routes/            HTTP API for documents and chat
├── scripts/ingest.js  Adds documents from the command line
├── tests/
└── rag/
    ├── pipeline.js      Connects all the steps. Start reading here
    ├── loader.js        Extracts text from files
    ├── chunker.js       Splits text into chunks
    ├── embedder.js      Creates embeddings with OpenAI
    ├── vectorStore.js   Stores and searches chunks in Qdrant
    ├── tokenize.js      Splits text into words for BM25
    ├── retrieveBM25.js  Keyword search
    ├── rrf.js           Combines both search results
    ├── prompts.js       Instructions for the model
    ├── generator.js     Rewrites questions and streams answers
    ├── lock.js          Stops uploads of the same file from clashing
    └── index.js         Connects the pipeline to OpenAI and Qdrant
```

## API

| Request | What it does |
|---|---|
| `GET /api/documents` | Lists documents |
| `POST /api/documents` | Adds one document (form field: `file`) |
| `DELETE /api/documents/:docId` | Removes a document |
| `POST /api/chat` | Answers a question |

With the app running, you can ask a question from the terminal:

```bash
curl -N http://localhost:3001/api/chat \
  -H "Content-Type: application/json" \
  -d '{"question": "Who is Sam Altman?"}'
```

The body can also include `docIds`, to search only some documents, and `history`, a list of earlier messages. The answer is streamed as server-sent events: `sources`, then many `token` events, then `done` or `error`.

## Good to know

- **Your data:** document text is sent to OpenAI and stored in your Qdrant cluster. Don't upload anything you can't share with those services.
- **Cost:** adding documents and asking questions both use your OpenAI account.
- **No login:** the server only accepts connections from your own computer. Add authentication before deploying it.
- **Scanned PDFs** don't work, because they contain images instead of text. Run OCR on them first.
- **Large collections:** keyword search reads every chunk of the selected documents for each question, so it will slow down with thousands of documents.
- **AI can make mistakes.** Check the sources for anything important.

## Troubleshooting

| Problem | Fix |
|---|---|
| "Missing environment variables" | Fill in the variables it names in `.env` |
| "Can't reach the server" | Run `npm run dev` from the main folder. Inside `client/`, it starts only the UI |
| "No text found in this file" | The file is empty or scanned. Scanned files need OCR |
| Something else went wrong | Look for the error in the terminal where the app is running |
