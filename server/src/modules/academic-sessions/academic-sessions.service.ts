import { AcademicSession, Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../utils/apiError';
import type {
  CreateAcademicSessionInput,
  ListAcademicSessionsQuery,
  UpdateAcademicSessionInput,
  UpdateAcademicSessionStatusInput,
} from './academic-sessions.schemas';

export interface AcademicSessionDTO {
  id: string;
  label: string;
  startDate: string | null;
  endDate: string | null;
  status: AcademicSession['status'];
  createdAt: string;
  updatedAt: string;
}

function toDTO(session: AcademicSession): AcademicSessionDTO {
  return {
    id: session.id,
    label: session.label,
    startDate: session.startDate ? session.startDate.toISOString() : null,
    endDate: session.endDate ? session.endDate.toISOString() : null,
    status: session.status,
    createdAt: session.createdAt.toISOString(),
    updatedAt: session.updatedAt.toISOString(),
  };
}

function mapKnownError(error: unknown): unknown {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    return ApiError.conflict('An academic year with this label already exists.', {
      label: 'An academic year with this label already exists.',
    });
  }
  return error;
}

export interface AcademicSessionListResult {
  academicSessions: AcademicSessionDTO[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export async function listAcademicSessions(query: ListAcademicSessionsQuery): Promise<AcademicSessionListResult> {
  const where: Prisma.AcademicSessionWhereInput = {};
  if (query.status) where.status = query.status;

  const skip = (query.page - 1) * query.pageSize;
  const [total, sessions] = await Promise.all([
    prisma.academicSession.count({ where }),
    prisma.academicSession.findMany({ where, orderBy: { label: 'desc' }, skip, take: query.pageSize }),
  ]);

  return {
    academicSessions: sessions.map(toDTO),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

export async function listAllActiveAcademicSessions(): Promise<AcademicSessionDTO[]> {
  const sessions = await prisma.academicSession.findMany({ where: { status: 'ACTIVE' }, orderBy: { label: 'desc' } });
  return sessions.map(toDTO);
}

export async function getAcademicSessionById(id: string): Promise<AcademicSessionDTO> {
  const session = await prisma.academicSession.findUnique({ where: { id } });
  if (!session) throw ApiError.notFound('Academic year not found.');
  return toDTO(session);
}

export async function createAcademicSession(input: CreateAcademicSessionInput): Promise<AcademicSessionDTO> {
  try {
    const session = await prisma.academicSession.create({
      data: {
        label: input.label,
        startDate: input.startDate ? new Date(input.startDate) : null,
        endDate: input.endDate ? new Date(input.endDate) : null,
        status: input.status,
      },
    });
    return toDTO(session);
  } catch (error) {
    throw mapKnownError(error);
  }
}

export async function updateAcademicSession(id: string, input: UpdateAcademicSessionInput): Promise<AcademicSessionDTO> {
  const existing = await prisma.academicSession.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Academic year not found.');

  try {
    const session = await prisma.$transaction(async (tx) => {
      // "Only one academic year should normally be marked ACTIVE" — turning
      // this one on turns every other one off, in the same transaction.
      if (input.status === 'ACTIVE') {
        await tx.academicSession.updateMany({
          where: { status: 'ACTIVE', id: { not: id } },
          data: { status: 'INACTIVE' },
        });
      }
      return tx.academicSession.update({
        where: { id },
        data: {
          label: input.label,
          startDate: input.startDate ? new Date(input.startDate) : null,
          endDate: input.endDate ? new Date(input.endDate) : null,
          status: input.status,
        },
      });
    });
    return toDTO(session);
  } catch (error) {
    throw mapKnownError(error);
  }
}

export async function updateAcademicSessionStatus(
  id: string,
  input: UpdateAcademicSessionStatusInput,
): Promise<AcademicSessionDTO> {
  const existing = await prisma.academicSession.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Academic year not found.');

  const session = await prisma.$transaction(async (tx) => {
    if (input.status === 'ACTIVE') {
      await tx.academicSession.updateMany({
        where: { status: 'ACTIVE', id: { not: id } },
        data: { status: 'INACTIVE' },
      });
    }
    return tx.academicSession.update({ where: { id }, data: { status: input.status } });
  });
  return toDTO(session);
}

/**
 * The explicit "Set Active" action (spec §"Academic Year Management"):
 * always turns this session on and every other one off, even if this one was
 * already ACTIVE — unlike `updateAcademicSessionStatus`, which is a no-op
 * toggle if you pass the status it's already at.
 */
export async function setActiveAcademicSession(id: string): Promise<AcademicSessionDTO> {
  const existing = await prisma.academicSession.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Academic year not found.');

  const session = await prisma.$transaction(async (tx) => {
    await tx.academicSession.updateMany({ where: { id: { not: id } }, data: { status: 'INACTIVE' } });
    return tx.academicSession.update({ where: { id }, data: { status: 'ACTIVE' } });
  });
  return toDTO(session);
}
