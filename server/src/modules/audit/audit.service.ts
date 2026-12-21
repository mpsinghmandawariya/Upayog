import { ClientSession, Types } from "mongoose";
import { logger } from "../../config/logger";
import { AuditLogModel } from "./auditLog.model";

export interface RecordAuditInput {
  organizationId?: string | Types.ObjectId;
  businessId?: string | Types.ObjectId;
  actorUserId?: string | Types.ObjectId;
  action: string;
  resourceType: string;
  resourceId?: string;
  requestId?: string;
  ipAddress?: string;
  metadata?: Record<string, unknown>;
  session?: ClientSession | null;
}

export async function recordAuditLog(input: RecordAuditInput): Promise<void> {
  try {
    await AuditLogModel.create(
      [
        {
          organizationId: input.organizationId,
          businessId: input.businessId,
          actorUserId: input.actorUserId,
          action: input.action,
          resourceType: input.resourceType,
          resourceId: input.resourceId,
          requestId: input.requestId,
          ipAddress: input.ipAddress,
          metadata: input.metadata
        }
      ],
      input.session ? { session: input.session } : undefined
    );
  } catch (err) {
    logger.warn("Audit log write failed", {
      action: input.action,
      error: err instanceof Error ? err.message : "Unknown error"
    });
  }
}
