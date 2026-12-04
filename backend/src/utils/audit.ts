import { Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';

export interface AuditLogInput {
  adminId: string;
  action: string;
  entityType: string;
  entityId: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
}

export async function recordAuditLog(
  input: AuditLogInput,
  tx?: Prisma.TransactionClient
): Promise<void> {
  const client = tx ?? prisma;
  await client.auditLog.create({
    data: {
      adminId: input.adminId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      detailsJson: (input.details ?? undefined) as Prisma.InputJsonValue | undefined,
      ipAddress: input.ipAddress,
    },
  });
}
