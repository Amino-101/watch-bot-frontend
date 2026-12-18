import { JobStatus } from '../models/api.models';

/** Chip colours and names for a run's status, the same on every page. */
export const STATUS_CLASSES: Record<JobStatus, string> = {
  pending: 'bg-blue-50 text-blue-600',
  running: 'bg-blue-50 text-blue-600',
  completed: 'bg-emerald-50 text-emerald-700',
  failed: 'bg-red-50 text-red-600',
  cancelled: 'bg-slate-100 text-slate-500',
};

export const STATUS_LABELS: Record<JobStatus, string> = {
  pending: 'Queued',
  running: 'Running',
  completed: 'Ready',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

/** Threat 1–5 as a small square's colours. */
export function threatClass(t: number | null | undefined): string {
  if (!t) return 'bg-slate-100 text-slate-400';
  if (t >= 5) return 'bg-red-600 text-white';
  if (t >= 4) return 'bg-red-50 text-red-600';
  if (t >= 3) return 'bg-amber-50 text-amber-700';
  return 'bg-slate-100 text-slate-500';
}
