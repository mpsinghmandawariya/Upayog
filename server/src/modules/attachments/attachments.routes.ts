import crypto from "crypto";
import { Request, Response, Router } from "express";
import multer from "multer";
import { ConfigurableStorageAdapter, getAllIntegrationStatuses } from "../../integrations/providers";
import { requireAuth } from "../../middleware/auth";
import { requireTenant } from "../../middleware/tenant";
import { sendSuccess } from "../../utils/apiResponse";
import { BadRequestError } from "../../utils/appError";
import { asyncHandler } from "../../utils/asyncHandler";
import { AttachmentModel } from "./attachment.model";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf"
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new BadRequestError("Only JPEG, PNG, WebP images and PDF files are allowed"));
      return;
    }
    cb(null, true);
  }
});

const storageAdapter = new ConfigurableStorageAdapter();
const attachmentsRouter = Router();

attachmentsRouter.use(requireAuth, requireTenant);

attachmentsRouter.get("/integrations-status", (_req: Request, res: Response) => {
  return sendSuccess(res, 200, "Integration adapter statuses", getAllIntegrationStatuses());
});

attachmentsRouter.post(
  "/upload",
  upload.single("file"),
  asyncHandler(async (req: Request, res: Response) => {
    if (!req.file) {
      throw new BadRequestError("File field 'file' is required");
    }

    const entityType = String(req.body?.entityType || "GENERAL");
    const entityId = String(req.body?.entityId || "unassigned");
    const ext = req.file.originalname.split(".").pop()?.toLowerCase() || "bin";
    const key = `${req.tenant!.businessId}/${entityType}/${crypto.randomUUID()}.${ext}`;

    const uploaded = await storageAdapter.uploadObject({
      key,
      contentType: req.file.mimetype,
      body: req.file.buffer
    });

    const readiness = storageAdapter.getReadiness();
    const attachment = await AttachmentModel.create({
      businessId: req.tenant!.businessId,
      entityType,
      entityId,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      sizeBytes: req.file.size,
      storageProvider: readiness.provider === "AWS_S3" ? "AWS_S3" : "LOCAL_DISK",
      storageKey: uploaded.key,
      url: uploaded.url,
      uploadedByUserId: req.authUser!.id
    });

    return sendSuccess(res, 201, "File uploaded", { attachment });
  })
);

export { attachmentsRouter };
