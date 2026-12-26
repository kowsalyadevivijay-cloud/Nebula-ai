import { Router } from "express";
import { requireAuth } from "../../middleware/auth.middleware.js";
import {
  uploadMiddleware,
  handleUploadError,
  uploadDocument,
  getDocuments,
  deleteDocument,
} from "./rag.controller.js";

const router = Router();

router.use(requireAuth);
router.post("/upload", uploadMiddleware.single("file"), handleUploadError, uploadDocument);
router.get("/documents", getDocuments);
router.delete("/documents/:fileName", deleteDocument);

export default router;
