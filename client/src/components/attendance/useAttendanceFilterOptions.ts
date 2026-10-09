import { useEffect, useState } from 'react';
import { subjectApi } from '@/lib/academicApi';
import { facultyApi } from '@/lib/facultyApi';

interface Option {
  value: string;
  label: string;
}

/**
 * Subject and teacher dropdown options for the admin attendance filters —
 * real Module 3 records. A failed load just leaves the dropdown empty; the
 * list itself still works without those two filters.
 */
export function useAttendanceFilterOptions() {
  const [subjects, setSubjects] = useState<Option[]>([]);
  const [teachers, setTeachers] = useState<Option[]>([]);

  useEffect(() => {
    let cancelled = false;
    subjectApi
      .listAll()
      .then(({ subjects: list }) => {
        if (cancelled) return;
        setSubjects(list.map((subject) => ({ value: subject.id, label: `${subject.name} (${subject.code})` })));
      })
      .catch(() => undefined);
    // GET /faculty caps pageSize at 50 (see README → "A bug Module 4 found in Module 3").
    facultyApi
      .list({ pageSize: 50, sortBy: 'name', sortDir: 'asc' })
      .then(({ faculty }) => {
        if (cancelled) return;
        setTeachers(faculty.map((member) => ({ value: member.id, label: member.user.name })));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  return { subjects, teachers };
}
