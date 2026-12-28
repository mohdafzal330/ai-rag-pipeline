import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import express from "express";
import { MulterError } from "multer";
import { HttpError } from "./errors.js";
import { chatRouter } from "./routes/chat.js";
import { documentsRouter } from "./routes/documents.js";

const CLIENT_BUILD = fileURLToPath(new URL("../client/dist", import.meta.url));

function toResponse(error) {
    if (error instanceof HttpError) return [error.status, error.message];
    if (error instanceof MulterError) {
        return error.code === "LIMIT_FILE_SIZE"
            ? [413, "This file is over the 10 MB limit."]
            : [400, "Upload one file at a time."];
    }
    if (error.type === "entity.parse.failed") return [400, "The request is not valid JSON."];
    if (error.type === "entity.too.large") return [413, "The request is too large."];
    console.error(error);
    return [500, "Something went wrong on the server. Check the server log, then try again."];
}

export function createApp(rag) {
    const app = express();
    app.disable("x-powered-by");
    app.use(express.json({ limit: "1mb" }));

    app.use("/api/documents", documentsRouter(rag));
    app.use("/api/chat", chatRouter(rag));
    app.use("/api", () => {
        throw new HttpError(404, "Not found.");
    });

    if (existsSync(CLIENT_BUILD)) app.use(express.static(CLIENT_BUILD));

    app.use((error, req, res, next) => {
        if (res.headersSent) return next(error);
        const [status, message] = toResponse(error);
        res.status(status).json({ error: message });
    });
    return app;
}
