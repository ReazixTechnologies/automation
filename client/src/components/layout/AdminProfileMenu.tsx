import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, Settings, UserCircle } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';

/** The topbar's Profile / Settings / Logout menu (spec §"Top Bar"). */
export function AdminProfileMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) setIsOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  const handleLogout = async () => {
    setIsSigningOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        className="flex items-center gap-2 rounded-[--radius-field] border border-line-strong bg-surface px-3 py-2 text-left transition-colors hover:bg-navy-50"
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-navy-50 text-navy">
          <UserCircle aria-hidden="true" className="size-5" />
        </span>
        <span className="hidden sm:block">
          <p className="text-sm font-semibold leading-tight text-ink">{user?.name}</p>
          <p className="text-[11px] leading-tight text-muted">Administrator</p>
        </span>
        <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted" />
      </button>

      {isOpen && (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-1.5 w-52 overflow-hidden rounded-[--radius-field] border border-line bg-surface py-1 shadow-[0_8px_24px_rgba(11,42,74,0.14)]"
        >
          <div className="border-b border-line px-3.5 py-2.5 sm:hidden">
            <p className="text-sm font-semibold text-ink">{user?.name}</p>
            <p className="text-[11px] text-muted">{user?.email}</p>
          </div>
          <Link
            to="/admin/profile"
            onClick={() => setIsOpen(false)}
            role="menuitem"
            className="flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-ink hover:bg-navy-50"
          >
            <UserCircle aria-hidden="true" className="size-4 text-muted" />
            Profile
          </Link>
          <Link
            to="/admin/settings"
            onClick={() => setIsOpen(false)}
            role="menuitem"
            className="flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-ink hover:bg-navy-50"
          >
            <Settings aria-hidden="true" className="size-4 text-muted" />
            Settings
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={handleLogout}
            disabled={isSigningOut}
            className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm text-danger hover:bg-danger-50 disabled:opacity-60"
          >
            <LogOut aria-hidden="true" className="size-4" />
            {isSigningOut ? 'Signing out…' : 'Logout'}
          </button>
        </div>
      )}
    </div>
  );
}
