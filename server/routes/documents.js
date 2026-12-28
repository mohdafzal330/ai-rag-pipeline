import { Router } from "express";
import multer from "multer";
import { HttpError } from "../errors.js";

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024, files: 1 },
    defParamCharset: "utf8",
});

export function documentsRouter(rag) {
    const router = Router();

    router.get("/", async (req, res) => {
        res.json({ documents: await rag.listDocuments() });
    });

    router.post("/", upload.single("file"), async (req, res) => {
        if (!req.file) throw new HttpError(400, "Choose a file to upload.");
        const document = await rag.ingest({ name: req.file.originalname, buffer: req.file.buffer });
        res.status(201).json({ document });
    });

    router.delete("/:docId", async (req, res) => {
        await rag.deleteDocument(req.params.docId);
        res.status(204).end();
    });

    return router;
}
