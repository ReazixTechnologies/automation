import type { Request, Response } from 'express';
import { listAuditLogs } from '../audit-logs/audit-logs.service';
import { badRequestFrom } from '../../shared/controllerHelpers';
import { overviewQuerySchema } from './dashboard.schemas';
import { getDashboardOverview, getDashboardStats } from './dashboard.service';

export async function getStats(_req: Request, res: Response): Promise<void> {
  const stats = await getDashboardStats();
  res.status(200).json(stats);
}

export async function getRecentActivity(_req: Request, res: Response): Promise<void> {
  const result = await listAuditLogs({ page: 1, pageSize: 8 });
  res.status(200).json({ logs: result.logs });
}

/** Module 10 — the filtered admin overview. Read-only: it never writes attendance data. */
export async function getOverview(req: Request, res: Response): Promise<void> {
  const parsed = overviewQuerySchema.safeParse(req.query);
  if (!parsed.success) throw badRequestFrom(parsed.error);
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(await getDashboardOverview(parsed.data));
}
