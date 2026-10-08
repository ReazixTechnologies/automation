import { AuditLog, Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import type { ListAuditLogsQuery } from './audit-logs.schemas';

export interface AuditLogDTO {
  id: string;
  userId: string | null;
  userName: string;
  action: string;
  entityType: string | null;
  entityId: string | null;
  description: string;
  createdAt: string;
}

function toDTO(log: AuditLog): AuditLogDTO {
  return {
    id: log.id,
    userId: log.userId,
    userName: log.userName,
    action: log.action,
    entityType: log.entityType,
    entityId: log.entityId,
    description: log.description,
    createdAt: log.createdAt.toISOString(),
  };
}

export interface AuditLogListResult {
  logs: AuditLogDTO[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export async function listAuditLogs(query: ListAuditLogsQuery): Promise<AuditLogListResult> {
  const where: Prisma.AuditLogWhereInput = {};
  if (query.action) where.action = query.action;
  if (query.entityType) where.entityType = query.entityType;
  if (query.userId) where.userId = query.userId;
  if (query.search) {
    where.OR = [
      { description: { contains: query.search, mode: 'insensitive' } },
      { userName: { contains: query.search, mode: 'insensitive' } },
      { action: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  const skip = (query.page - 1) * query.pageSize;
  const [total, logs] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: query.pageSize }),
  ]);

  return {
    logs: logs.map(toDTO),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

/** Every distinct action code currently in the log, for the filter dropdown — never a hardcoded list that could drift. */
export async function listDistinctActions(): Promise<string[]> {
  const rows = await prisma.auditLog.findMany({ distinct: ['action'], select: { action: true }, orderBy: { action: 'asc' } });
  return rows.map((r) => r.action);
}
