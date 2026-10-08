import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import type { ListAttendanceRecordsQuery, ListAttendanceSessionsQuery } from './attendance.schemas';

const SESSION_INCLUDE = {
  subject: true,
  teacher: { include: { user: true } },
  division: true,
  _count: { select: { records: { where: { status: 'PRESENT' } } } },
} satisfies Prisma.AttendanceSessionInclude;

type SessionWithRelations = Prisma.AttendanceSessionGetPayload<{ include: typeof SESSION_INCLUDE }>;

export interface AttendanceSessionDTO {
  id: string;
  subject: { id: string; name: string; code: string };
  teacher: { id: string; name: string } | null;
  division: { id: string; name: string } | null;
  date: string;
  startTime: string;
  endTime: string;
  status: SessionWithRelations['status'];
  presentCount: number;
  createdAt: string;
}

function toSessionDTO(session: SessionWithRelations): AttendanceSessionDTO {
  return {
    id: session.id,
    subject: { id: session.subject.id, name: session.subject.name, code: session.subject.code },
    teacher: session.teacher ? { id: session.teacher.id, name: session.teacher.user.name } : null,
    division: session.division ? { id: session.division.id, name: session.division.name } : null,
    date: session.date.toISOString(),
    startTime: session.startTime,
    endTime: session.endTime,
    status: session.status,
    presentCount: session._count.records,
    createdAt: session.createdAt.toISOString(),
  };
}

export interface AttendanceSessionListResult {
  sessions: AttendanceSessionDTO[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export async function listAttendanceSessions(query: ListAttendanceSessionsQuery): Promise<AttendanceSessionListResult> {
  const where: Prisma.AttendanceSessionWhereInput = {};
  if (query.subjectId) where.subjectId = query.subjectId;
  if (query.teacherId) where.teacherId = query.teacherId;
  if (query.divisionId) where.divisionId = query.divisionId;
  if (query.status) where.status = query.status;
  if (query.date) {
    const day = new Date(query.date);
    if (!Number.isNaN(day.getTime())) {
      const nextDay = new Date(day);
      nextDay.setUTCDate(nextDay.getUTCDate() + 1);
      where.date = { gte: day, lt: nextDay };
    }
  }
  if (query.search) {
    where.OR = [
      { subject: { name: { contains: query.search, mode: 'insensitive' } } },
      { subject: { code: { contains: query.search, mode: 'insensitive' } } },
      { teacher: { user: { name: { contains: query.search, mode: 'insensitive' } } } },
    ];
  }

  const skip = (query.page - 1) * query.pageSize;
  const [total, sessions] = await Promise.all([
    prisma.attendanceSession.count({ where }),
    prisma.attendanceSession.findMany({
      where,
      orderBy: [{ date: 'desc' }, { startTime: 'desc' }],
      skip,
      take: query.pageSize,
      include: SESSION_INCLUDE,
    }),
  ]);

  return {
    sessions: sessions.map(toSessionDTO),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

const RECORD_INCLUDE = {
  student: { include: { user: true } },
  session: { include: { subject: true, teacher: { include: { user: true } } } },
} satisfies Prisma.AttendanceRecordInclude;

type RecordWithRelations = Prisma.AttendanceRecordGetPayload<{ include: typeof RECORD_INCLUDE }>;

export interface AttendanceRecordDTO {
  id: string;
  student: { id: string; name: string; prn: string };
  subject: { id: string; name: string; code: string };
  teacher: { id: string; name: string } | null;
  date: string;
  status: RecordWithRelations['status'];
  method: string | null;
  markedAt: string;
}

function toRecordDTO(record: RecordWithRelations): AttendanceRecordDTO {
  return {
    id: record.id,
    student: { id: record.student.id, name: record.student.user.name, prn: record.student.prn },
    subject: { id: record.session.subject.id, name: record.session.subject.name, code: record.session.subject.code },
    teacher: record.session.teacher ? { id: record.session.teacher.id, name: record.session.teacher.user.name } : null,
    date: record.session.date.toISOString(),
    status: record.status,
    method: record.method,
    markedAt: record.markedAt.toISOString(),
  };
}

export interface AttendanceRecordListResult {
  records: AttendanceRecordDTO[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export async function listAttendanceRecords(query: ListAttendanceRecordsQuery): Promise<AttendanceRecordListResult> {
  const where: Prisma.AttendanceRecordWhereInput = {};
  if (query.studentId) where.studentId = query.studentId;
  if (query.status) where.status = query.status;

  const sessionWhere: Prisma.AttendanceSessionWhereInput = {};
  if (query.subjectId) sessionWhere.subjectId = query.subjectId;
  if (query.teacherId) sessionWhere.teacherId = query.teacherId;
  if (query.date) {
    const day = new Date(query.date);
    if (!Number.isNaN(day.getTime())) {
      const nextDay = new Date(day);
      nextDay.setUTCDate(nextDay.getUTCDate() + 1);
      sessionWhere.date = { gte: day, lt: nextDay };
    }
  }
  if (Object.keys(sessionWhere).length > 0) where.session = sessionWhere;

  if (query.search) {
    where.OR = [
      { student: { user: { name: { contains: query.search, mode: 'insensitive' } } } },
      { student: { prn: { contains: query.search, mode: 'insensitive' } } },
      { session: { subject: { name: { contains: query.search, mode: 'insensitive' } } } },
    ];
  }

  const skip = (query.page - 1) * query.pageSize;
  const [total, records] = await Promise.all([
    prisma.attendanceRecord.count({ where }),
    prisma.attendanceRecord.findMany({
      where,
      orderBy: { markedAt: 'desc' },
      skip,
      take: query.pageSize,
      include: RECORD_INCLUDE,
    }),
  ]);

  return {
    records: records.map(toRecordDTO),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}
