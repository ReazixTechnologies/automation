import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarRange, KeyRound, Settings, UserCircle } from 'lucide-react';
import { useToast } from '@/hooks/useToast';
import { academicSessionApi } from '@/lib/academicApi';
import type { AcademicSession } from '@/types/academic';

export default function AdminSettingsPage() {
  const { showToast } = useToast();
  const [activeSession, setActiveSession] = useState<AcademicSession | null | undefined>(undefined);
  const [allSessions, setAllSessions] = useState<AcademicSession[]>([]);
  const [activatingId, setActivatingId] = useState<string | null>(null);

  const loadSessions = useCallback(() => {
    academicSessionApi
      .listAll()
      .then(({ academicSessions }) => {
        setAllSessions(academicSessions);
        setActiveSession(academicSessions.find((s) => s.status === 'ACTIVE') ?? null);
      })
      .catch(() => setActiveSession(null));
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const handleSetActive = async (session: AcademicSession) => {
    setActivatingId(session.id);
    try {
      const { message } = await academicSessionApi.activate(session.id);
      showToast(message, 'success');
      loadSessions();
    } catch {
      showToast('Could not set this as the active academic year. Please try again.', 'error');
    } finally {
      setActivatingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy">Settings</h1>
        <p className="mt-1 text-sm text-muted">Minimal system configuration for SmartAttend Pro.</p>
      </div>

      <div className="rounded-[--radius-card] border border-line bg-surface p-5">
        <div className="flex items-center gap-3 border-b border-line pb-4">
          <span className="flex size-11 items-center justify-center rounded-full bg-navy-50 text-navy">
            <CalendarRange aria-hidden="true" className="size-6" />
          </span>
          <div>
            <p className="font-semibold text-ink">Academic Configuration</p>
            <p className="text-sm text-muted">Controls which academic year is currently active across the system.</p>
          </div>
        </div>

        <div className="mt-4">
          {activeSession === undefined && <p className="text-sm text-muted">Loading academic years…</p>}
          {activeSession === null && allSessions.length === 0 && (
            <p className="text-sm text-muted">
              No academic years exist yet.{' '}
              <Link to="/admin/academic-years" className="font-semibold text-navy hover:underline">
                Add one
              </Link>
              .
            </p>
          )}
          {allSessions.length > 0 && (
            <div className="flex flex-col gap-2">
              <p className="text-sm text-ink">
                Active academic year:{' '}
                <span className="font-semibold">{activeSession ? activeSession.label : 'Not available'}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {allSessions
                  .filter((session) => session.status !== 'ACTIVE')
                  .map((session) => (
                    <button
                      key={session.id}
                      type="button"
                      onClick={() => handleSetActive(session)}
                      disabled={activatingId === session.id}
                      className="inline-flex items-center gap-1.5 rounded-[--radius-field] border border-line-strong px-3 py-1.5 text-xs font-semibold text-navy transition-colors hover:bg-navy-50 disabled:opacity-60"
                    >
                      {activatingId === session.id ? 'Setting…' : `Set ${session.label} Active`}
                    </button>
                  ))}
              </div>
              <Link to="/admin/academic-years" className="mt-1 inline-block text-xs font-semibold text-navy hover:underline">
                Manage academic years →
              </Link>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <Link
          to="/admin/profile"
          className="flex items-center gap-3 rounded-[--radius-card] border border-line bg-surface p-5 transition-colors hover:border-navy-100 hover:bg-navy-50"
        >
          <span className="flex size-11 items-center justify-center rounded-full bg-navy-50 text-navy">
            <UserCircle aria-hidden="true" className="size-6" />
          </span>
          <div>
            <p className="font-semibold text-ink">Admin Profile</p>
            <p className="text-sm text-muted">Edit your name and contact details.</p>
          </div>
        </Link>

        <Link
          to="/admin/profile"
          className="flex items-center gap-3 rounded-[--radius-card] border border-line bg-surface p-5 transition-colors hover:border-navy-100 hover:bg-navy-50"
        >
          <span className="flex size-11 items-center justify-center rounded-full bg-navy-50 text-navy">
            <KeyRound aria-hidden="true" className="size-6" />
          </span>
          <div>
            <p className="font-semibold text-ink">Security</p>
            <p className="text-sm text-muted">Change your account password.</p>
          </div>
        </Link>
      </div>

      <div className="rounded-[--radius-card] border border-dashed border-line-strong bg-canvas p-5 text-sm text-muted">
        <div className="flex items-center gap-2 text-ink">
          <Settings aria-hidden="true" className="size-4" />
          <p className="font-semibold">That's it for now.</p>
        </div>
        <p className="mt-1">
          Additional system settings (notifications, integrations, advanced reporting configuration) will be added
          only when those features are actually built.
        </p>
      </div>
    </div>
  );
}
