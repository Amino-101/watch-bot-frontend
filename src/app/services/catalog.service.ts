import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';

import { AnalystInfo, Competitor, ProviderInfo } from '../models/api.models';
import { CompetitorApi, MetaApi } from './api.service';
import { OrgContextService } from './org-context.service';

/**
 * Data many pages need: AI providers, the analyst in use, and the selected organization's
 * competitors (for filters and names). Loaded once, refreshed by whichever page changes it.
 */
@Injectable({ providedIn: 'root' })
export class CatalogService {
  private meta = inject(MetaApi);
  private competitorApi = inject(CompetitorApi);
  private ctx = inject(OrgContextService);

  readonly providers = signal<ProviderInfo[]>([]);
  readonly analyst = signal<AnalystInfo | null>(null);
  readonly competitors = signal<Competitor[]>([]);
  readonly competitorsLoaded = signal(false);
  readonly error = signal<string | null>(null);

  readonly competitorOptions = computed(() => this.competitors().map((c) => ({ value: c.id, label: c.name, hint: c.segment })));
  /** True when the analyst in use can search the web (needed for the web search option). */
  readonly canSearch = computed(() => !!this.analyst()?.configured && !!this.analyst()?.can_search);
  private inFlight = { providers: false, analyst: false };

  constructor() {
    // Another organization, another competitor list.
    effect(() => {
      const org = this.ctx.selected();
      untracked(() => {
        this.competitors.set([]);
        this.competitorsLoaded.set(false);
        if (org) this.reloadCompetitors();
      });
    });
  }

  /** Fetches whatever is still missing; safe to call from any page (it retries after a backend restart). */
  load(): void {
    if (!this.providers().length && !this.inFlight.providers) {
      this.inFlight.providers = true;
      this.meta.providers().subscribe({
        next: (list) => this.providers.set(list),
        complete: () => (this.inFlight.providers = false),
        error: () => (this.inFlight.providers = false),
      });
    }
    if (!this.analyst() && !this.inFlight.analyst) {
      this.inFlight.analyst = true;
      this.meta.analyst().subscribe({
        next: (info) => this.analyst.set(info),
        complete: () => (this.inFlight.analyst = false),
        error: () => (this.inFlight.analyst = false),
      });
    }
  }

  /** Signed out: drop what the last user loaded. */
  reset(): void {
    this.analyst.set(null);
    this.competitors.set([]);
    this.competitorsLoaded.set(false);
    this.error.set(null);
  }

  reloadCompetitors(): void {
    const org = this.ctx.selected();
    if (!org) return;
    this.competitorApi.list(org.id).subscribe({
      next: (list) => {
        if (this.ctx.selected()?.id !== org.id) return;
        this.competitors.set(list);
        this.competitorsLoaded.set(true);
        this.error.set(null);
      },
      error: () => this.error.set('Cannot reach the API. Is the backend running on port 8010?'),
    });
  }

  setAnalyst(info: AnalystInfo): void {
    this.analyst.set(info);
  }

  provider(id: string | null | undefined): ProviderInfo | undefined {
    return id ? this.providers().find((p) => p.id === id) : undefined;
  }

  /** Display name for a provider id, falling back to the id itself. */
  label(id: string | null | undefined): string {
    return this.provider(id)?.label ?? ({ anthropic: 'Anthropic', openai: 'OpenAI', google: 'Google' } as Record<string, string>)[id ?? ''] ?? id ?? 'Unknown';
  }

  competitorName(id: string): string {
    return this.competitors().find((c) => c.id === id)?.name ?? 'Unknown';
  }
}
