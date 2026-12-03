/** Flat semantic colour for a percentage: green ≥ 60, amber ≥ 40, red below. */
export function percentTone(percentage: number | null): string {
  if (percentage === null) return 'text-muted';
  if (percentage >= 60) return 'text-success';
  if (percentage >= 40) return 'text-warning';
  return 'text-danger';
}

export function formatMark(value: number | null): string {
  if (value === null) return '—';
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/0$/, '');
}
