# AI RAG Pipeline

Upload documents and ask questions about them. Answers come only from your files, with numbered sources you can open and check.

Built with Express, React, OpenAI and Qdrant.

## Setup

You need Node.js 22.12 or later, an OpenAI API key and a Qdrant Cloud cluster.

```bash
npm install
cp .env.example .env   # then fill in your keys
npm run dev
```

Open http://localhost:5173.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the API (port 3001) and the UI (port 5173), reloading on changes |
| `npm test` | Runs the tests. They don't call OpenAI or Qdrant |
| `npm run build && npm start` | Builds the UI, then serves everything on http://localhost:3001 |
| `npm run ingest -- file.pdf` | Indexes files from the command line |

## How it works

**Adding a document:** load (PDF, DOCX, TXT, MD) → chunk → embed → store in Qdrant

**Asking a question:** rewrite follow-ups → search by meaning (Qdrant) and by keywords (BM25) → combine with RRF → stream an answer with sources

| File in `server/rag/` | Job |
|---|---|
| `loader.js` | Extracts text from a file |
| `chunker.js` | Splits text into chunks of up to 1,000 characters, labelled by section |
| `embedder.js` | Creates embeddings with OpenAI |
| `vectorStore.js` | Stores, searches, lists and deletes in Qdrant |
| `tokenize.js`, `retrieveBM25.js` | Keyword search |
| `rrf.js` | Combines both result lists with reciprocal rank fusion |
| `prompts.js`, `generator.js` | Write the answer |
| `pipeline.js` | Connects the steps. **Start reading here** |
| `lock.js` | Makes uploads of the same file wait for each other |

`server/routes/` holds the HTTP API and `client/` holds the React UI.

## API

| Request | Purpose |
|---|---|
| `GET /api/documents` | List documents |
| `POST /api/documents` | Upload one file (form field `file`, up to 10 MB) |
| `DELETE /api/documents/:docId` | Remove a document |
| `POST /api/chat` | Ask a question. Body: `{ question, history?, docIds? }`. Streams server-sent events |

## Limitations

- There is no login, so the server only accepts connections from your own computer. Add authentication before deploying it.
- Uploading a file with the same name replaces the earlier version.
- Scanned PDFs need OCR first.
- Keyword search reads every chunk of the selected documents for each question. That's fine for a small collection, but slow for thousands of documents.
