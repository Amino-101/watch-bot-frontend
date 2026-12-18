import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { CompetitorFormComponent } from './competitor-form.component';
import { PageComponent } from '../../components/page.component';
import { SourceFormComponent } from './source-form.component';
import { SwitchComponent } from '../../components/switch.component';
import { ThreatComponent } from '../../components/threat.component';
import { PRIORITIES, SOURCE_KINDS } from '../../content/labels';
import { Competitor, Source } from '../../models/api.models';
import { CompetitorApi, apiErrorMessage } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { CatalogService } from '../../services/catalog.service';
import { ConfirmService } from '../../services/confirm.service';
import { RunStateService } from '../../services/run-state.service';
import { ToastService } from '../../services/toast.service';
import { utc } from '../../ui/format';
import { AgoPipe } from '../../ui/pipes';

@Component({
  selector: 'app-competitor-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AgoPipe, DatePipe, RouterLink, PageComponent, CompetitorFormComponent, SourceFormComponent, ThreatComponent, SwitchComponent],
  template: `
    <app-page [title]="c()?.name ?? 'Competitor'" [subtitle]="c() ? c()!.segment + ' · ' + priorities[c()!.priority].label : ''" icon="pi-user" back="/competitors" backLabel="Competitors">
      @if (c() && canEdit()) {
        <button actions type="button" class="btn-secondary" (click)="editing.set(true)"><i class="pi pi-pencil" style="font-size: 0.6rem"></i> Edit</button>
      }
    @if (c(); as c) {

      <div class="mb-5 grid gap-5 lg:grid-cols-3">
        <!-- Profile -->
        <section class="card px-5 py-4 lg:col-span-2">
          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <p class="mini-caps mb-1">Products & positioning</p>
              <p class="text-xs leading-relaxed text-slate-700">{{ c.description || '—' }}</p>
            </div>
            <div>
              <p class="mini-caps mb-1">What we watch for</p>
              <p class="text-xs leading-relaxed text-slate-700">{{ c.watch_notes || '—' }}</p>
            </div>
          </div>
          <div class="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3">
            @if (c.website) {
              <a [href]="c.website" target="_blank" rel="noopener noreferrer" class="text-xs break-all text-blue-600 hover:underline"><i class="pi pi-globe mr-1" style="font-size: 0.65rem"></i>{{ c.website }}</a>
            }
            <span class="flex-1"></span>
            <app-switch label="Watched" hint="Paused competitors are left out of analyses" [checked]="c.is_active" [disabled]="!canEdit()" (toggled)="toggleActive(c)" />
          </div>
        </section>

        <!-- Numbers -->
        <section class="card grid grid-cols-2 gap-y-3 px-5 py-4">
          <div>
            <p class="mini-caps">Items, 30 days</p>
            <p class="mt-0.5 text-xl font-semibold text-slate-900 tabular-nums">{{ c.stats.items_30d }}</p>
          </div>
          <div>
            <p class="mini-caps">Items captured</p>
            <p class="mt-0.5 text-xl font-semibold text-slate-900 tabular-nums">{{ c.stats.items_total }}</p>
          </div>
          <div>
            <p class="mini-caps">Top threat</p>
            <div class="mt-1"><app-threat [value]="c.stats.max_threat_90d" /></div>
            <p class="mt-0.5 text-[0.6rem] text-slate-400">highest item, last 90 days</p>
          </div>
          <div>
            <p class="mini-caps">Last activity</p>
            <p class="mt-1 text-xs text-slate-700">{{ c.stats.last_item_at | ago }}</p>
          </div>
        </section>
      </div>

      <!-- Sources -->
      <section class="card mb-5">
        <div class="card-header">
          <p class="card-title"><i class="pi pi-link text-slate-400" style="font-size: 0.8rem"></i> Sources</p>
          @if (canEdit()) {
            <button type="button" class="btn-soft" (click)="editSource(null)"><i class="pi pi-plus" style="font-size: 0.6rem"></i> Add source</button>
          }
        </div>
        <div class="divide-y divide-slate-50">
          @for (s of c.sources; track s.id) {
            <div class="flex flex-wrap items-start gap-3 px-4 py-3 sm:px-5" [class.opacity-60]="!s.is_active">
              <span class="mt-1.5 h-2 w-2 shrink-0 rounded-full" [class]="s.last_status === 'ok' ? 'bg-emerald-500' : s.last_status === 'error' ? 'bg-red-500' : 'bg-slate-300'" [title]="s.last_status" aria-hidden="true"></span>
              <div class="min-w-0 flex-1">
                <p class="text-xs font-semibold text-slate-800">
                  {{ s.label }} <span class="ml-1 font-normal text-slate-400">{{ kinds[s.kind].label }}{{ s.include_pattern ? ' · matching ' + s.include_pattern : '' }}</span>
                </p>
                <a [href]="s.url" target="_blank" rel="noopener noreferrer" class="block truncate text-[0.7rem] text-blue-600 hover:underline">{{ s.url }}</a>
                <p class="mt-0.5 text-[0.7rem] text-slate-500">
                  @switch (s.last_status) {
                    @case ('ok') {
                      Read {{ checked(s) | date: 'd MMM, HH:mm' }}: {{ s.last_item_count }} item(s)
                      @if (s.resolved && s.kind === 'auto') {
                        · <span class="text-slate-400">as {{ s.resolved }}</span>
                      }
                    }
                    @case ('error') {
                      <span class="text-red-600">{{ s.last_error }}</span>
                    }
                    @default {
                      Not read yet. The next analysis reads it.
                    }
                  }
                </p>
              </div>
              @if (canEdit()) {
                <div class="flex shrink-0 items-center gap-1">
                  <app-switch [checked]="s.is_active" [ariaLabel]="'Read ' + s.label" (toggled)="toggleSource(s)" />
                  <button type="button" class="btn-icon" title="Edit or test" [attr.aria-label]="'Edit or test ' + s.label" (click)="editSource(s)"><i class="pi pi-pencil" style="font-size: 0.65rem"></i></button>
                  <button type="button" class="btn-icon-danger" title="Delete" [attr.aria-label]="'Delete ' + s.label" (click)="removeSource(s)"><i class="pi pi-trash" style="font-size: 0.65rem"></i></button>
                </div>
              }
            </div>
          } @empty {
            <p class="px-5 py-6 text-center text-xs text-slate-500">No sources yet. Add the competitor's blog, newsroom or GitHub repo; WatchBot works out how to read it.</p>
          }
        </div>
      </section>

      @if (canEdit()) {
        <div class="flex justify-end">
          <button type="button" class="btn-ghost !text-red-600 hover:!bg-red-50" (click)="remove(c)"><i class="pi pi-trash" style="font-size: 0.65rem"></i> Delete competitor</button>
        </div>
      }

      <app-competitor-form [(open)]="editing" [competitor]="c" (saved)="load()" />
      <app-source-form [(open)]="sourceOpen" [competitorId]="c.id" [source]="sourceEditing()" (saved)="load()" />
    } @else if (error()) {
      <div class="banner-error mt-6" role="alert">
        <i class="pi pi-exclamation-circle" style="font-size: 0.75rem"></i>
        <span class="flex-1">{{ error() }}</span>
        <a routerLink="/competitors" class="font-semibold underline">All competitors</a>
      </div>
    } @else {
      <div class="py-20 text-center text-slate-400" role="status" aria-label="Loading"><i class="pi pi-spin pi-spinner" style="font-size: 1.2rem"></i></div>
    }
    </app-page>
  `,
})
export class CompetitorDetailComponent {
  readonly id = input.required<string>();

  private readonly api = inject(CompetitorApi);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly router = inject(Router);
  private readonly catalog = inject(CatalogService);
  private readonly runState = inject(RunStateService);
  private readonly auth = inject(AuthService);

  protected readonly priorities = PRIORITIES;
  protected readonly kinds = SOURCE_KINDS;
  protected readonly canEdit = computed(() => this.auth.can('sources:write'));
  protected readonly c = signal<Competitor | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly editing = signal(false);
  protected readonly sourceOpen = signal(false);
  protected readonly sourceEditing = signal<Source | null>(null);

  constructor() {
    effect(() => {
      this.id();
      untracked(() => this.load());
    });
    // An analysis reads the sources: show their new status when it finishes.
    effect(() => {
      if (this.runState.finished()) untracked(() => this.load());
    });
  }

  load(): void {
    this.api.get(this.id()).subscribe({
      next: (c) => {
        this.c.set(c);
        this.catalog.reloadCompetitors();
      },
      error: (err) => this.error.set(apiErrorMessage(err)),
    });
  }

  protected checked(s: Source) {
    return utc(s.last_checked_at);
  }

  protected toggleActive(c: Competitor): void {
    this.api.update(c.id, { is_active: !c.is_active }).subscribe({ next: () => this.load(), error: (err) => this.toast.error(apiErrorMessage(err)) });
  }

  protected editSource(s: Source | null): void {
    this.sourceEditing.set(s);
    this.sourceOpen.set(true);
  }

  protected toggleSource(s: Source): void {
    this.api.updateSource(s.id, { is_active: !s.is_active }).subscribe({ next: () => this.load(), error: (err) => this.toast.error(apiErrorMessage(err)) });
  }

  protected async removeSource(s: Source): Promise<void> {
    const ok = await this.confirm.ask({ title: `Delete the source "${s.label}"?`, message: 'Items already captured from it are kept.' });
    if (!ok) return;
    this.api.removeSource(s.id).subscribe({
      next: () => {
        this.toast.success('Source deleted.');
        this.load();
      },
      error: (err) => this.toast.error(apiErrorMessage(err)),
    });
  }

  protected async remove(c: Competitor): Promise<void> {
    const ok = await this.confirm.ask({
      title: `Delete ${c.name}?`,
      message: `Its sources and all ${c.stats.items_total} captured item(s) are deleted. Briefs already written keep their text. To stop watching without losing history, switch "Watched" off instead.`,
    });
    if (!ok) return;
    this.api.remove(c.id).subscribe({
      next: () => {
        this.toast.success(`${c.name} deleted.`);
        this.catalog.reloadCompetitors();
        this.router.navigate(['/competitors']);
      },
      error: (err) => this.toast.error(apiErrorMessage(err)),
    });
  }
}
