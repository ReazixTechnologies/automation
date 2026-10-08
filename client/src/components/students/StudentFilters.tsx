import { useEffect, useState } from 'react';
import { ArrowDownAZ, ArrowUpAZ, Search } from 'lucide-react';
import { Select } from '@/components/ui/Select';
import type {
  AcademicYear,
  Department,
  Division,
  EnrollmentStatus,
  SortDir,
  StudentListQuery,
  StudentOptions,
  StudentSortBy,
} from '@/types/student';

interface StudentFiltersProps {
  query: StudentListQuery;
  options: StudentOptions | null;
  onChange: (patch: Partial<StudentListQuery>) => void;
}

const SORT_OPTIONS: { value: StudentSortBy; label: string }[] = [
  { value: 'name', label: 'Name' },
  { value: 'prn', label: 'PRN' },
  { value: 'rollNumber', label: 'Roll Number' },
  { value: 'year', label: 'Year' },
];

const SEARCH_DEBOUNCE_MS = 350;

export function StudentFilters({ query, options, onChange }: StudentFiltersProps) {
  // Local echo of the search box so typing feels instant while the request to
  // the server (which does the actual filtering) is debounced.
  const [searchDraft, setSearchDraft] = useState(query.search ?? '');

  useEffect(() => {
    setSearchDraft(query.search ?? '');
  }, [query.search]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      if (searchDraft !== (query.search ?? '')) onChange({ search: searchDraft, page: 1 });
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchDraft]);

  return (
    <div className="flex flex-col gap-3 border-b border-line p-4 sm:p-5">
      <div className="flex items-center gap-2 rounded-[--radius-field] border border-line-strong bg-surface px-3 transition-colors focus-within:border-navy">
        <Search aria-hidden="true" className="size-4 shrink-0 text-muted" />
        <input
          type="search"
          value={searchDraft}
          onChange={(event) => setSearchDraft(event.target.value)}
          placeholder="Search students by name, PRN, roll number or email…"
          aria-label="Search students"
          className="min-h-11 w-full bg-transparent py-2 text-sm text-ink outline-none placeholder:text-muted/70"
        />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Select
          label="Department"
          hideLabel
          value={query.department ?? ''}
          onChange={(e) =>
            onChange({ department: (e.target.value || undefined) as Department | undefined, page: 1 })
          }
          options={options?.departments ?? []}
          placeholder="All departments"
        />

        <Select
          label="Year"
          hideLabel
          value={query.year ?? ''}
          onChange={(e) =>
            onChange({ year: (e.target.value || undefined) as AcademicYear | undefined, page: 1 })
          }
          options={options?.years ?? []}
          placeholder="All years"
        />

        <Select
          label="Division"
          hideLabel
          value={query.division ?? ''}
          onChange={(e) =>
            onChange({ division: (e.target.value || undefined) as Division | undefined, page: 1 })
          }
          options={options?.divisions ?? []}
          placeholder="All divisions"
        />

        <Select
          label="Status"
          hideLabel
          value={query.status ?? ''}
          onChange={(e) =>
            onChange({ status: (e.target.value || undefined) as EnrollmentStatus | undefined, page: 1 })
          }
          options={options?.statuses ?? []}
          placeholder="All statuses"
        />

        <Select
          label="Sort by"
          hideLabel
          value={query.sortBy ?? 'name'}
          onChange={(e) => onChange({ sortBy: e.target.value as StudentSortBy })}
          options={SORT_OPTIONS}
        />

        <button
          type="button"
          onClick={() => onChange({ sortDir: (query.sortDir === 'asc' ? 'desc' : 'asc') as SortDir })}
          className="flex min-h-11 items-center justify-center gap-2 rounded-[--radius-field] border border-line-strong bg-surface px-3 text-sm font-medium text-ink transition-colors hover:bg-navy-50"
          aria-label={query.sortDir === 'asc' ? 'Sort descending' : 'Sort ascending'}
        >
          {query.sortDir === 'asc' ? (
            <ArrowDownAZ aria-hidden="true" className="size-4 text-muted" />
          ) : (
            <ArrowUpAZ aria-hidden="true" className="size-4 text-muted" />
          )}
          {query.sortDir === 'asc' ? 'Ascending' : 'Descending'}
        </button>
      </div>
    </div>
  );
}
