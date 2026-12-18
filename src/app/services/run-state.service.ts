import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, Subscription, map, tap } from 'rxjs';

import { RunCreate, RunDetail, RunSummary, isActiveStatus } from '../models/api.models';
import { RunApi } from './api.service';
import { CatalogService } from './catalog.service';
import { ToastService } from './toast.service';

const PHASES: Record<string, string> = {
  queued: 'Starting',
  fetching: 'Reading sources',
  searching: 'Searching the web',
  analyzing: 'Analysing items',
  writing: 'Writing the brief',
  done: 'Done',
};

/**
 * The analysis in progress, app-wide: the Run page starts one, the sidebar shows its progress,
 * and a toast says how it went (with a link to the brief) wherever the user is when it finishes.
 */
@Injectable({ providedIn: 'root' })
export class RunStateService {
  private api = inject(RunApi);
  private toast = inject(ToastService);
  private catalog = inject(CatalogService);
  private router = inject(Router);

  readonly current = signal<RunDetail | null>(null);
  /** Bumped when a run finishes, so pages listing briefs can reload. */
  readonly finished = signal(0);
  private sub: Subscription | null = null;

  /** "Reading sources 4/14", "Analysing items 12/40"... */
  readonly phaseLabel = computed(() => phaseLabel(this.current()));
  /** 0-100, a rough sense of progress across the phases. */
  readonly progress = computed(() => progress(this.current()));

  start(orgId: string, body: RunCreate): Observable<RunSummary> {
    return this.api.start(orgId, body).pipe(tap((run) => this.follow(run.id)));
  }

  /** Follow a run started elsewhere (found on page load, or in another tab). */
  follow(id: string): void {
    if (this.current()?.id === id && this.sub) return;
    this.sub?.unsubscribe();
    this.sub = this.api.watch(id).subscribe({
      next: (run) => {
        this.current.set(run);
        if (!isActiveStatus(run.status)) this.done(run);
      },
      error: () => this.current.set(null),
    });
  }

  /** Stop a queued or running analysis. Resolves with the run as it now stands. */
  cancel(id: string): Observable<RunSummary> {
    return this.api.cancel(id).pipe(
      tap(() => {
        // The watcher sees the new status on its next poll and finishes; refresh lists now anyway.
        this.finished.update((n) => n + 1);
      }),
    );
  }

  /** Queue the same analysis again and follow it. */
  rerun(id: string): Observable<RunSummary> {
    return this.api.rerun(id).pipe(tap((run) => this.follow(run.id)));
  }

  /** Pick up the newest run of an organization if it is still going. */
  resume(orgId: string): void {
    this.api
      .list(orgId, 1)
      .pipe(map(([latest]) => latest))
      .subscribe({ next: (latest) => latest && isActiveStatus(latest.status) && this.follow(latest.id) });
  }

  private done(run: RunDetail): void {
    this.sub = null;
    this.finished.update((n) => n + 1);
    this.catalog.reloadCompetitors();
    const view = { label: 'Open the brief', run: () => this.router.navigate(['/brief', run.id]) };
    if (run.status === 'failed') {
      this.toast.error(run.error ?? 'The analysis failed.', { title: 'Analysis failed', action: view });
    } else if (run.status === 'cancelled') {
      this.toast.info(`${run.period_label}: stopped before the brief was written.`, { title: 'Analysis cancelled' });
    } else {
      const cards = run.content?.cards.length ?? 0;
      const text = `${run.period_label}: ${cards} news item${cards === 1 ? '' : 's'} in the brief`;
      if (run.sources_failed || run.notes.length) this.toast.warning(text, { title: 'Brief ready, with warnings', action: view });
      else this.toast.success(text, { title: 'Brief ready', action: view });
    }
    setTimeout(() => this.current.set(null), 4000);
  }
}

export function phaseLabel(r: RunSummary | null): string {
  if (!r) return '';
  if (r.status === 'completed') return 'Brief ready';
  if (r.status === 'failed') return 'Analysis failed';
  if (r.status === 'cancelled') return 'Analysis cancelled';
  if (r.phase === 'fetching' && r.sources_total) return `${PHASES['fetching']} ${r.sources_done}/${r.sources_total}`;
  if (r.phase === 'analyzing' && r.to_analyze) return `${PHASES['analyzing']} ${r.analyzed + r.analyze_failed}/${r.to_analyze}`;
  return PHASES[r.phase] ?? 'Working';
}

export function progress(r: RunSummary | null): number {
  if (!r) return 0;
  if (!isActiveStatus(r.status)) return 100;
  const fetch = r.sources_total ? r.sources_done / r.sources_total : 1;
  const analyse = r.to_analyze ? (r.analyzed + r.analyze_failed) / r.to_analyze : 0;
  switch (r.phase) {
    case 'queued':
      return 2;
    case 'fetching':
      return Math.round(5 + fetch * 25);
    case 'searching':
      return 35;
    case 'analyzing':
      return Math.round(40 + analyse * 45);
    case 'writing':
      return 90;
    default:
      return 95;
  }
}
