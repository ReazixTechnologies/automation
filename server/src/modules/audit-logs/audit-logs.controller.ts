import type { Request, Response } from 'express';
import { badRequestFrom } from '../../shared/controllerHelpers';
import { listAuditLogsQuerySchema } from './audit-logs.schemas';
import { listAuditLogs, listDistinctActions } from './audit-logs.service';

export async function list(req: Request, res: Response): Promise<void> {
  const parsed = listAuditLogsQuerySchema.safeParse(req.query);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const result = await listAuditLogs(parsed.data);
  res.status(200).json(result);
}

export async function getActions(_req: Request, res: Response): Promise<void> {
  const actions = await listDistinctActions();
  res.status(200).json({ actions });
}
