import { cn } from '@/lib/cn';

interface StudentAvatarProps {
  name: string;
  photoUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES = {
  sm: 'size-9 text-xs',
  md: 'size-11 text-sm',
  lg: 'size-20 text-2xl',
} as const;

// A small fixed palette keyed off the name, so the same student always gets
// the same tint instead of a random color on every render.
const TINTS = ['bg-navy-50 text-navy', 'bg-gold-50 text-gold-600', 'bg-success-50 text-success'];

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}

function tintFor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = (hash + name.charCodeAt(i)) % TINTS.length;
  return TINTS[hash];
}

/**
 * Renders the student's uploaded photo when present; otherwise a neutral
 * initials avatar. Never falls back to a stock/random photograph — see
 * README → "Student profile avatars".
 */
export function StudentAvatar({ name, photoUrl, size = 'md' }: StudentAvatarProps) {
  if (photoUrl) {
    return (
      <img
        src={photoUrl}
        alt=""
        className={cn('shrink-0 rounded-full object-cover ring-1 ring-line', SIZE_CLASSES[size])}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full font-bold',
        SIZE_CLASSES[size],
        tintFor(name),
      )}
    >
      {initialsOf(name) || '—'}
    </span>
  );
}
