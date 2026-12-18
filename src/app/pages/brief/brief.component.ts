import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';

import { MenuComponent } from '../../components/menu.component';
import { ModalComponent } from '../../components/modal.component';
import { NoOrgNoticeComponent } from '../../components/no-org-notice.component';
import { PageComponent } from '../../components/page.component';
import { SegmentOption, SegmentedComponent } from '../../components/segmented.component';
import { SelectComponent, SelectOption } from '../../components/select.component';
import { PRESET_ADJECTIVE } from '../../content/labels';
import { PeriodOption, Preset, RunDetail, RunSummary, isActiveStatus } from '../../models/api.models';
import { RunApi, apiErrorMessage } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { CatalogService } from '../../services/catalog.service';
import { ConfirmService } from '../../services/confirm.service';
import { OrgContextService } from '../../services/org-context.service';
import { RunStateService } from '../../services/run-state.service';
import { ToastService } from '../../services/toast.service';
import { UiStateService } from '../../services/ui-state.service';
import { ago, shortDateTime } from '../../ui/format';
import { BriefSnapshotComponent } from './brief-snapshot.component';
import { CardFilter, NO_FILTER, briefTitle, originsText } from './brief.utils';
import { CompetitorTableComponent } from './competitor-table.component';
import { DeepDivesComponent } from './deep-dives.component';
import { NewsMatrixComponent } from './news-matrix.component';
import { RecommendationsComponent } from './recommendations.component';

type Span = Exclude<Preset, 'custom'>;

const SPANS: SegmentOption<Span>[] = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'quarter', label: 'Quarter' },
  { value: 'year', label: 'Year' },
];
const SCHEDULE_LABEL = { off: 'Manual updates', weekly: 'Updates weekly', monthly: 'Updates monthly' } as const;

/**
 * The home page: the latest brief for the chosen week, month, quarter or year, with one action
 * (Update now). Older briefs open from History; a specific one lives at /brief/:id.
 */
@Component({
  selector: 'app-brief',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    RouterLink,
    BriefSnapshotComponent,
    CompetitorTableComponent,
    DeepDivesComponent,
    MenuComponent,
    ModalComponent,
    NewsMatrixComponent,
    NoOrgNoticeComponent,
    PageComponent,
    RecommendationsComponent,
    SegmentedComponent,
    SelectComponent,
  ],
  template: `
    @if (ctx.loaded() && !ctx.selected()) {
      <app-page title="Brief" icon="pi-file"><app-no-org-notice /></app-page>
    } @else {
      <app-page [title]="title()" icon="pi-file">
        <span subtitle>
          {{ shown()?.period_label ?? periodLabel() }}
          @if (shown(); as r) {
            · updated {{ updatedAgo(r) }}
          }
          ·
          <a routerLink="/settings/organization" class="font-semibold text-slate-600 hover:text-blue-700 hover:underline">{{ scheduleLabel() }}</a>
        </span>

        <ng-container actions>
          @if (canRun()) {
            <button type="button" class="btn-primary" [disabled]="!canUpdate()" [title]="updateHint()" (click)="updateNow()">
              <i class="pi" [class]="activeRun() ? 'pi-spin pi-spinner' : 'pi-refresh'" style="font-size: 0.7rem"></i>
              {{ activeRun() ? 'Updating…' : 'Update now' }}
            </button>
          }
          @if (shown()?.content) {
            <app-menu label="Share" icon="pi-share-alt">
              <a class="menu-item" [href]="api.htmlUrl(shown()!.id)" target="_blank" rel="noopener"><i class="pi pi-external-link w-4 text-slate-400"></i> Open as a page</a>
              <a class="menu-item" [href]="api.htmlUrl(shown()!.id, true)"><i class="pi pi-download w-4 text-slate-400"></i> Download HTML</a>
              <button type="button" class="menu-item" (click)="copyMarkdown()"><i class="pi pi-copy w-4 text-slate-400"></i> Copy Markdown</button>
            </app-menu>
          }
          <app-menu ariaLabel="More" icon="pi-ellipsis-h">
            @if (canRun()) {
              <button type="button" class="menu-item" (click)="openCustom()"><i class="pi pi-calendar w-4 text-slate-400"></i> Custom dates…</button>
            }
            <a class="menu-item" routerLink="/settings/organization"><i class="pi pi-clock w-4 text-slate-400"></i> Automatic updates</a>
            @if (shown() && canRun()) {
              <button type="button" class="menu-item-danger" (click)="deleteShown()"><i class="pi pi-trash w-4"></i> Delete this brief</button>
            }
          </app-menu>
        </ng-container>

        <div toolbar class="flex flex-wrap items-center gap-2">
          <app-segmented ariaLabel="Period" [options]="spans" [value]="span()" (valueChange)="pickSpan($event)" />
          <app-select class="w-52" [options]="periodOptions()" [value]="periodKey()" placeholder="Period" (valueChange)="pickPeriod($event)" />
          @if (history().length) {
            <app-menu label="History" icon="pi-history" align="left">
              @for (h of history(); track h.id) {
                <a class="menu-item" [routerLink]="['/brief', h.id]">
                  <span class="min-w-0 flex-1">
                    <span class="block truncate font-medium text-slate-800">{{ h.period_label }}</span>
                    <span class="block text-[0.65rem] text-slate-400">{{ adjective[h.preset] }} · {{ when(h.finished_at ?? h.created_at) }}{{ h.trigger === 'schedule' ? ' · automatic' : '' }}</span>
                  </span>
                  <span class="shrink-0 text-[0.65rem] tabular-nums">
                    @if (h.status === 'completed') {
                      <span class="font-semibold text-red-600">{{ h.counts.critical ?? 0 }}</span> ·
                      <span class="font-semibold text-orange-600">{{ h.counts.high ?? 0 }}</span> · {{ h.cards }}
                    } @else {
                      <span class="text-slate-400">{{ h.status }}</span>
                    }
                  </span>
                </a>
              }
            </app-menu>
          }
          @if (id()) {
            <a routerLink="/brief" class="text-xs font-semibold text-blue-600 hover:underline">Back to the latest</a>
          }
        </div>

        <!-- Progress, above the brief (which stays readable while a new one is written) -->
        @if (activeRun(); as a) {
          <section class="card mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5" role="status">
            <i class="pi pi-spin pi-spinner text-blue-600" style="font-size: 0.85rem"></i>
            <div class="min-w-0 flex-1 basis-56">
              <p class="text-xs font-semibold text-slate-800">{{ runState.phaseLabel() || 'Starting' }} · {{ a.period_label }}</p>
              <div class="mt-1.5 h-1 overflow-hidden rounded-full bg-slate-100">
                <div class="h-full rounded-full bg-blue-600 transition-all duration-500" [style.width.%]="runState.progress()"></div>
              </div>
            </div>
            <span class="text-[0.7rem] text-slate-500 tabular-nums">
              @if (a.sources_total) {
                {{ a.sources_done }}/{{ a.sources_total }} sources
              }
              @if (a.to_analyze) {
                · {{ a.analyzed }}/{{ a.to_analyze }} analysed
              }
            </span>
            @if (canRun()) {
              <button type="button" class="text-xs font-semibold text-slate-500 hover:text-red-600" (click)="cancel(a.id)">Cancel</button>
            }
          </section>
        }

        @if (loadError()) {
          <section class="card px-6 py-12 text-center">
            <i class="pi pi-file-excel mb-3 text-slate-300" style="font-size: 1.6rem"></i>
            <p class="text-sm font-semibold text-slate-800">{{ loadError() }}</p>
            <a routerLink="/brief" class="btn-secondary mt-4">Open the latest brief</a>
          </section>
        } @else if (shown()) {
          @let r = shown()!;
          @if (r.status === 'failed' || r.status === 'cancelled') {
            <section class="card px-6 py-10 text-center">
              <i class="pi mb-3" [class]="r.status === 'failed' ? 'pi-times-circle text-red-500' : 'pi-stop-circle text-slate-400'" style="font-size: 1.4rem"></i>
              <p class="text-sm font-semibold text-slate-900">The update for {{ r.period_label }} {{ r.status === 'failed' ? 'failed' : 'was cancelled' }}</p>
              @if (r.error) {
                <p class="mx-auto mt-2 max-w-xl text-xs break-words text-red-600">{{ r.error }}</p>
              }
              @if (canRun()) {
                <button type="button" class="btn-primary mt-5" [disabled]="!canUpdate()" (click)="tryAgain(r)"><i class="pi pi-replay" style="font-size: 0.65rem"></i> Try again</button>
              }
            </section>
          } @else if (r.content) {
            @let b = r.content!;
            @if (b.changes; as ch) {
              <section class="card mb-5 px-4 py-3 text-xs sm:px-5" aria-label="What changed">
                <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span class="font-semibold text-slate-800">Since {{ ch.previous_label }}:</span>
                  <span class="font-semibold text-blue-700">{{ ch.new }} new</span>
                  <span class="text-slate-300">·</span>
                  <span class="font-semibold text-orange-600">{{ ch.escalated }} escalated</span>
                  <span class="text-slate-300">·</span>
                  @if (ch.dropped.length) {
                    <button type="button" class="font-semibold text-slate-600 hover:underline" [attr.aria-expanded]="droppedOpen()" (click)="droppedOpen.set(!droppedOpen())">
                      {{ ch.dropped.length }} dropped <i class="pi" [class]="droppedOpen() ? 'pi-chevron-up' : 'pi-chevron-down'" style="font-size: 0.55rem"></i>
                    </button>
                  } @else {
                    <span class="text-slate-500">0 dropped</span>
                  }
                  <a [routerLink]="['/brief', ch.previous_id]" class="ml-auto text-slate-400 hover:text-blue-700 hover:underline">Open the previous brief</a>
                </div>
                @if (droppedOpen() && ch.dropped.length) {
                  <ul class="mt-2 space-y-1 border-t border-slate-100 pt-2 text-slate-600">
                    @for (d of ch.dropped; track $index) {
                      <li><strong class="text-slate-800">{{ d.competitor }}</strong>: {{ d.headline }} <span class="text-slate-400">(was {{ d.threat }}/5)</span></li>
                    }
                  </ul>
                }
              </section>
            }

            <app-brief-snapshot [brief]="b" [(filter)]="filter" />
            <app-news-matrix class="mb-8" [brief]="b" [(filter)]="filter" />
            @if (b.deep_dives.length) {
              <app-deep-dives class="mb-8" [dives]="b.deep_dives" [company]="b.company" />
            }
            @if (b.recommendations.length) {
              <app-recommendations class="mb-8" [recs]="b.recommendations" />
            }
            <div class="mb-8 grid gap-3 lg:grid-cols-2">
              @if (b.watch_next.length) {
                <article class="card px-4 py-4 sm:px-5">
                  <h2 class="mini-caps mb-2">Watch next</h2>
                  <ul class="list-disc space-y-1 pl-4 text-xs leading-relaxed text-slate-600">
                    @for (w of b.watch_next; track $index) {
                      <li>{{ w }}</li>
                    }
                  </ul>
                </article>
              }
              @if (b.competitors.length) {
                <app-competitor-table [rows]="b.competitors" (pick)="showCompetitor($event)" />
              }
            </div>

            <details class="card mb-4 px-4 py-3 text-xs text-slate-500 sm:px-5">
              <summary class="cursor-pointer font-semibold text-slate-600">How this brief was made</summary>
              <dl class="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-3">
                <div>
                  <dt class="mini-caps">Written</dt>
                  <dd class="mt-0.5 text-slate-700">{{ when(r.finished_at ?? r.created_at) }} · {{ r.trigger === 'schedule' ? 'automatic' : 'on request' }}</dd>
                </div>
                <div>
                  <dt class="mini-caps">AI model</dt>
                  <dd class="mt-0.5 break-words text-slate-700">{{ r.model ?? '—' }}</dd>
                </div>
                <div>
                  <dt class="mini-caps">Items</dt>
                  <dd class="mt-0.5 text-slate-700">{{ r.stats.items_in_period ?? 0 }} found · {{ r.stats.analysed ?? 0 }} analysed · {{ r.stats.standing ?? 0 }} standing</dd>
                </div>
                <div>
                  <dt class="mini-caps">Where they came from</dt>
                  <dd class="mt-0.5 text-slate-700">{{ origins(r) }}</dd>
                </div>
                <div>
                  <dt class="mini-caps">Sources</dt>
                  <dd class="mt-0.5 text-slate-700">{{ r.sources_total ? r.sources_done + ' read, ' + r.sources_failed + ' failed' : 'Not refreshed' }}</dd>
                </div>
                <div>
                  <dt class="mini-caps">Web search</dt>
                  <dd class="mt-0.5 text-slate-700">{{ r.web_search ? r.sweep_new + ' new item(s) found' : 'Off' }}</dd>
                </div>
              </dl>
              @if (r.notes.length) {
                <ul class="mt-3 space-y-1 text-amber-700">
                  @for (n of r.notes; track $index) {
                    <li><i class="pi pi-info-circle mr-1" style="font-size: 0.6rem"></i>{{ n }}</li>
                  }
                </ul>
              }
              @if (failedSources(r).length) {
                <p class="mini-caps mt-3 mb-1">Sources that failed</p>
                <ul class="space-y-1 break-words">
                  @for (s of failedSources(r); track s.source_id) {
                    <li><strong class="text-slate-700">{{ s.competitor }}</strong> · {{ s.label }}: <span class="text-red-600">{{ s.error }}</span></li>
                  }
                </ul>
              }
            </details>
          } @else if (isActive(r)) {
            <section class="card px-6 py-12 text-center text-xs text-slate-500">The brief appears here when the update finishes.</section>
          }
        } @else if (loading()) {
          <div class="py-16 text-center" role="status" aria-label="Loading the brief"><i class="pi pi-spin pi-spinner text-slate-400" style="font-size: 1.2rem"></i></div>
        } @else if (!activeRun()) {
          <!-- Nothing for this period yet: say what's missing, with one button to fix it -->
          <section class="card px-6 py-14 text-center">
            <i class="pi pi-file mb-3 text-slate-300" style="font-size: 1.6rem"></i>
            @if (catalog.competitorsLoaded() && !catalog.competitors().length) {
              <p class="text-sm font-semibold text-slate-800">Add the competitors to watch first</p>
              <p class="mx-auto mt-1 max-w-md text-xs text-slate-500">Paste a list from an AI assistant, or add them one by one.</p>
              <a routerLink="/competitors" class="btn-primary mt-5">Add competitors</a>
            } @else if (catalog.analyst() && !catalog.analyst()!.configured) {
              <p class="text-sm font-semibold text-slate-800">Connect the AI first</p>
              <p class="mx-auto mt-1 max-w-md text-xs text-slate-500">The AI reads the news and writes the brief.</p>
              @if (auth.can('analyst:write')) {
                <a routerLink="/settings/ai" class="btn-primary mt-5">Connect the AI</a>
              } @else {
                <p class="mt-3 text-xs font-semibold text-slate-600">Ask an admin to connect it.</p>
              }
            } @else {
              <p class="text-sm font-semibold text-slate-800">No brief for {{ periodLabel() }} yet</p>
              @if (canRun()) {
                <button type="button" class="btn-primary mt-5" [disabled]="!canUpdate()" (click)="updateNow()"><i class="pi pi-bolt" style="font-size: 0.65rem"></i> Write it now</button>
              }
            }
          </section>
        }
      </app-page>

      <!-- Custom dates -->
      <app-modal [(open)]="customOpen" title="Brief for custom dates" icon="pi-calendar" size="sm">
        <form (ngSubmit)="runCustom()">
          <div class="modal-body grid-cols-2">
            <div>
              <label class="field-label" for="cStart">From</label>
              <input id="cStart" name="start" type="date" class="form-input" [max]="today" [(ngModel)]="customStart" />
            </div>
            <div>
              <label class="field-label" for="cEnd">To</label>
              <input id="cEnd" name="end" type="date" class="form-input" [max]="today" [(ngModel)]="customEnd" />
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn-secondary" (click)="customOpen.set(false)">Cancel</button>
            <button type="submit" class="btn-primary" [disabled]="!customStart() || !customEnd() || customStart() > customEnd()">Write the brief</button>
          </div>
        </form>
      </app-modal>
    }
  `,
})
export class BriefComponent {
  /** Route parameter: a specific brief. Without it, the latest for the chosen period. */
  readonly id = input<string | undefined>(undefined);

  protected readonly api = inject(RunApi);
  protected readonly ctx = inject(OrgContextService);
  protected readonly auth = inject(AuthService);
  protected readonly catalog = inject(CatalogService);
  protected readonly runState = inject(RunStateService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly ui = inject(UiStateService);

  protected readonly spans = SPANS;
  protected readonly adjective = PRESET_ADJECTIVE;
  protected readonly today = new Date().toISOString().slice(0, 10);

  protected readonly span = this.ui.persisted<Span>('brief.span', 'month');
  protected readonly periodKey = signal<string | null>(null);
  protected readonly periods = signal<PeriodOption[]>([]);
  protected readonly runs = signal<RunSummary[]>([]);
  protected readonly runsLoaded = signal(false);
  protected readonly detail = signal<RunDetail | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly filter = signal<CardFilter>(NO_FILTER);
  protected readonly droppedOpen = signal(false);
  protected readonly starting = signal(false);
  protected readonly customOpen = signal(false);
  protected readonly customStart = signal('');
  protected readonly customEnd = signal(this.today);
  private detailSub: Subscription | null = null;

  protected readonly canRun = computed(() => this.auth.can('runs:start'));
  protected readonly title = computed(() => briefTitle(this.ctx.selected()?.market));
  protected readonly scheduleLabel = computed(() => SCHEDULE_LABEL[this.ctx.selected()?.schedule ?? 'off']);
  protected readonly periodOptions = computed<SelectOption[]>(() =>
    this.periods().map((p) => ({ value: p.key, label: p.current ? `${p.label} (so far)` : p.label })),
  );
  protected readonly periodLabel = computed(() => {
    const p = this.periods().find((x) => x.key === this.periodKey());
    return p ? (p.current ? `${p.label} (so far)` : p.label) : '';
  });
  /** The run being written for this organization, if any (from any tab or the schedule). */
  protected readonly activeRun = computed(() => {
    const r = this.runState.current();
    if (r && r.organization_id === this.ctx.selected()?.id && isActiveStatus(r.status)) return r;
    return this.runs().find((x) => isActiveStatus(x.status)) ?? null;
  });
  protected readonly history = computed(() => this.runs().filter((r) => !isActiveStatus(r.status)).slice(0, 30));
  /** Without an id: the newest finished brief for the chosen period, else the latest attempt at it. */
  private readonly chosenRun = computed(() => {
    const id = this.id();
    if (id) return id;
    const key = this.periodKey();
    const forPeriod = this.runs().filter((r) => r.preset === this.span() && r.filters?.period_key === key && !isActiveStatus(r.status));
    return (forPeriod.find((r) => r.status === 'completed') ?? forPeriod[0])?.id ?? null;
  });
  protected readonly shown = computed(() => {
    const d = this.detail();
    return d && d.id === this.chosenRun() ? d : null;
  });
  protected readonly loading = computed(() => !this.runsLoaded() || (!!this.chosenRun() && !this.shown() && !this.loadError()));
  protected readonly canUpdate = computed(
    () => this.canRun() && !this.activeRun() && !this.starting() && !!this.catalog.analyst()?.configured && this.catalog.competitors().length > 0,
  );
  protected readonly updateHint = computed(() => {
    if (this.activeRun()) return 'An update is running';
    if (!this.catalog.analyst()?.configured) return 'Connect the AI first (Settings → AI connection)';
    if (!this.catalog.competitors().length) return 'Add competitors first';
    return `Read the sources and write the brief for ${this.periodLabel()}`;
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => this.detailSub?.unsubscribe());

    // Periods and briefs of the organization in view; again when it changes or a run finishes.
    effect(() => {
      const org = this.ctx.selected();
      this.runState.finished();
      if (!org) return;
      untracked(() => this.loadRuns(org.id));
    });
    effect(() => {
      const org = this.ctx.selected();
      const span = this.span();
      if (!org) return;
      untracked(() => this.loadPeriods(org.id, span));
    });
    // A specific brief sets the period controls to its own period.
    effect(() => {
      const d = this.detail();
      if (!d || d.id !== this.id() || d.preset === 'custom') return;
      untracked(() => {
        if (d.preset !== this.span()) this.span.set(d.preset as Span);
        if (d.filters?.period_key) this.periodKey.set(d.filters.period_key);
      });
    });
    // Load (and, while it is being written, follow) the brief on show.
    effect(() => {
      const id = this.chosenRun();
      untracked(() => this.loadDetail(id));
    });
  }

  private loadRuns(orgId: string): void {
    this.api.list(orgId, 100).subscribe({
      next: (runs) => {
        this.runs.set(runs);
        this.runsLoaded.set(true);
        const live = runs.find((r) => isActiveStatus(r.status));
        if (live) this.runState.follow(live.id);
      },
      error: (err) => {
        this.runsLoaded.set(true);
        this.toast.error(apiErrorMessage(err), { title: 'Could not load the briefs' });
      },
    });
  }

  private loadPeriods(orgId: string, span: Span): void {
    this.api.periods(orgId, span, 12).subscribe({
      next: (list) => {
        this.periods.set(list);
        if (!list.some((p) => p.key === this.periodKey())) this.periodKey.set(list[0]?.key ?? null);
      },
    });
  }

  private loadDetail(id: string | null): void {
    this.detailSub?.unsubscribe();
    this.loadError.set(null);
    this.droppedOpen.set(false);
    if (!id) {
      this.detail.set(null);
      return;
    }
    if (this.detail()?.id !== id) this.filter.set(NO_FILTER);
    this.detailSub = this.api.watch(id, 3000).subscribe({
      next: (r) => this.detail.set(r),
      error: (err) => this.loadError.set(err?.status === 404 ? 'This brief no longer exists' : apiErrorMessage(err)),
    });
  }

  protected pickSpan(span: Span): void {
    this.span.set(span);
    this.periodKey.set(null);
    if (this.id()) this.router.navigateByUrl('/brief');
  }

  protected pickPeriod(key: string | null): void {
    this.periodKey.set(key);
    if (this.id()) this.router.navigateByUrl('/brief');
  }

  protected updateNow(): void {
    const org = this.ctx.selected();
    if (!org || !this.canUpdate()) return;
    this.start(org.id, { preset: this.span(), period_key: this.periodKey() });
  }

  protected tryAgain(r: RunDetail): void {
    const org = this.ctx.selected();
    if (!org) return;
    this.starting.set(true);
    this.runState.rerun(r.id).subscribe({
      next: () => this.started(),
      error: (err) => this.failedToStart(err),
    });
  }

  protected openCustom(): void {
    this.customOpen.set(true);
  }

  protected runCustom(): void {
    const org = this.ctx.selected();
    if (!org) return;
    this.customOpen.set(false);
    this.start(org.id, { preset: 'custom', start: this.customStart(), end: this.customEnd() });
  }

  private start(orgId: string, body: { preset: Preset; period_key?: string | null; start?: string; end?: string }): void {
    this.starting.set(true);
    this.runState.start(orgId, body).subscribe({
      next: () => this.started(),
      error: (err) => this.failedToStart(err),
    });
  }

  private started(): void {
    this.starting.set(false);
    const org = this.ctx.selected();
    if (org) this.loadRuns(org.id);
    if (this.id()) this.router.navigateByUrl('/brief');
  }

  private failedToStart(err: unknown): void {
    this.starting.set(false);
    this.toast.error(apiErrorMessage(err), { title: 'Could not start the update' });
  }

  protected cancel(id: string): void {
    this.runState.cancel(id).subscribe({
      error: (err) => this.toast.error(apiErrorMessage(err), { title: 'Could not cancel' }),
    });
  }

  protected async deleteShown(): Promise<void> {
    const r = this.shown();
    if (!r) return;
    const ok = await this.confirm.ask({ title: `Delete the brief for ${r.period_label}?`, message: 'The brief is removed for everyone. The news it was built from stays.', confirmLabel: 'Delete brief' });
    if (!ok) return;
    this.api.remove(r.id).subscribe({
      next: () => {
        this.toast.success('Brief deleted.');
        this.detail.set(null);
        this.runs.update((list) => list.filter((x) => x.id !== r.id));
        if (this.id()) this.router.navigateByUrl('/brief');
      },
      error: (err) => this.toast.error(apiErrorMessage(err), { title: 'Could not delete' }),
    });
  }

  protected copyMarkdown(): void {
    const r = this.shown();
    if (!r) return;
    this.api.markdown(r.id).subscribe({
      next: (md) =>
        navigator.clipboard.writeText(md).then(
          () => this.toast.success('Paste it into Slack, an email or a doc.', { title: 'Markdown copied' }),
          () => this.toast.error('The browser blocked the clipboard. Use Download instead.', { title: 'Could not copy' }),
        ),
      error: (err) => this.toast.error(apiErrorMessage(err), { title: 'Could not copy' }),
    });
  }

  protected showCompetitor(name: string): void {
    this.filter.update((f) => ({ ...f, competitor: name }));
    document.querySelector('app-news-matrix')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  protected isActive(r: RunSummary): boolean {
    return isActiveStatus(r.status);
  }

  protected updatedAgo(r: RunSummary): string {
    return ago(r.finished_at ?? r.created_at);
  }

  protected when(iso: string | null): string {
    return shortDateTime(iso);
  }

  protected origins(r: RunDetail): string {
    return originsText(r);
  }

  protected failedSources(r: RunDetail) {
    return (r.log ?? []).filter((s) => s.status === 'error');
  }
}
