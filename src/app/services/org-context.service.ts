import { Injectable, computed, inject, signal } from '@angular/core';

import { Organization } from '../models/api.models';
import { OrgApi, apiErrorMessage } from './api.service';

const STORAGE_KEY = 'watchbot.selectedOrgId';

function readStoredId(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/** App-wide "which organization am I working on" state, as in RankBot. */
@Injectable({ providedIn: 'root' })
export class OrgContextService {
  private api = inject(OrgApi);

  readonly orgs = signal<Organization[]>([]);
  readonly loaded = signal(false);
  readonly error = signal<string | null>(null);
  private readonly selectedId = signal<string | null>(readStoredId());

  readonly selected = computed<Organization | null>(() => {
    const orgs = this.orgs();
    return orgs.find((o) => o.id === this.selectedId()) ?? orgs[0] ?? null;
  });

  load(): void {
    this.api.list().subscribe({
      next: (orgs) => {
        this.orgs.set(orgs);
        this.error.set(null);
        this.loaded.set(true);
      },
      error: (err) => {
        this.error.set(apiErrorMessage(err));
        this.loaded.set(true);
      },
    });
  }

  /** Signed out: forget the list (the next user may see other organizations). */
  reset(): void {
    this.orgs.set([]);
    this.loaded.set(false);
    this.error.set(null);
  }

  select(id: string): void {
    this.selectedId.set(id);
    try {
      localStorage.setItem(STORAGE_KEY, id);
    } catch {
      /* storage unavailable: selection just won't persist */
    }
  }

  replace(org: Organization): void {
    this.orgs.update((list) => list.map((o) => (o.id === org.id ? org : o)).sort((a, b) => a.name.localeCompare(b.name)));
  }

  add(org: Organization): void {
    this.orgs.update((list) => [...list, org].sort((a, b) => a.name.localeCompare(b.name)));
    this.select(org.id);
  }

  removed(id: string): void {
    this.orgs.update((list) => list.filter((o) => o.id !== id));
  }
}
