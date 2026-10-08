import type { Request, Response } from 'express';
import { listAuditLogs } from '../audit-logs/audit-logs.service';
import { getDashboardStats } from './dashboard.service';

export async function getStats(_req: Request, res: Response): Promise<void> {
  const stats = await getDashboardStats();
  res.status(200).json(stats);
}

export async function getRecentActivity(_req: Request, res: Response): Promise<void> {
  const result = await listAuditLogs({ page: 1, pageSize: 8 });
  res.status(200).json({ logs: result.logs });
}
