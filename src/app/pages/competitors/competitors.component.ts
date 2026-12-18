import { ChangeDetectionStrategy, Component, computed, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { AiImportComponent } from '../../components/ai-import.component';
import { MenuComponent } from '../../components/menu.component';
import { NoOrgNoticeComponent } from '../../components/no-org-notice.component';
import { PageComponent } from '../../components/page.component';
import { PaginatorComponent, pageOf } from '../../components/paginator.component';
import { SegmentOption, SegmentedComponent } from '../../components/segmented.component';
import { ThreatComponent } from '../../components/threat.component';
import { PRIORITIES } from '../../content/labels';
import { Competitor } from '../../models/api.models';
import { OrgApi, apiErrorMessage } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { CatalogService } from '../../services/catalog.service';
import { OrgContextService } from '../../services/org-context.service';
import { ToastService } from '../../services/toast.service';
import { UiStateService } from '../../services/ui-state.service';
import { downloadFile, slug } from '../../ui/download';
import { AgoPipe } from '../../ui/pipes';
import { CompetitorFormComponent } from './competitor-form.component';
import { segmentOptions, sortCompetitors, sourceHealth } from './competitors.utils';

@Component({
  selector: 'app-competitors',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    AgoPipe,
    AiImportComponent,
    CompetitorFormComponent,
    MenuComponent,
    NoOrgNoticeComponent,
    PageComponent,
    PaginatorComponent,
    SegmentedComponent,
    ThreatComponent,
  ],
  template: `
    @if (ctx.loaded() && !ctx.selected()) {
      <app-page title="Competitors" icon="pi-users"><app-no-org-notice /></app-page>
    } @else {
      <app-page title="Competitors" subtitle="Who WatchBot watches, and where it reads their news." icon="pi-users">
        <ng-container actions>
          @if (canEdit()) {
            <button type="button" class="btn-primary" (click)="aiOpen.set(true)"><i class="pi pi-sparkles" style="font-size: 0.65rem"></i> Add with AI</button>
            <button type="button" class="btn-secondary" (click)="adding.set(true)"><i class="pi pi-plus" style="font-size: 0.65rem"></i> Add manually</button>
          }
          <app-menu ariaLabel="More" icon="pi-ellipsis-h">
            <button type="button" class="menu-item" (click)="exportList()"><i class="pi pi-download w-4 text-slate-400"></i> Export as JSON</button>
            @if (canEdit()) {
              <button type="button" class="menu-item" (click)="fileInput.click()"><i class="pi pi-upload w-4 text-slate-400"></i> Import a JSON file</button>
            }
          </app-menu>
        </ng-container>
      <input #fileInput type="file" accept=".json,application/json" class="hidden" aria-label="Watch list file to import" (change)="pickFile($event)" />

      <section class="card overflow-hidden">
        <div class="card-header flex-wrap">
          <app-segmented ariaLabel="Segment" [options]="segmentTabs()" [value]="segment()" (valueChange)="segment.set($event); page.set(1)" />
          <div class="relative w-full sm:w-56">
            <i class="pi pi-search pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" style="font-size: 0.65rem"></i>
            <input
              class="h-9 w-full rounded-full bg-slate-100 pr-3 pl-8 text-xs text-slate-800 transition-colors placeholder:text-slate-400 hover:bg-slate-200/60 focus:bg-white focus:ring-2 focus:ring-blue-200 focus:outline-none sm:h-8"
              placeholder="Find a competitor…"
              aria-label="Find a competitor"
              [value]="query()"
              (input)="query.set($any($event.target).value); page.set(1)"
            />
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th class="ui-th">Competitor</th>
                <th class="ui-th hidden lg:table-cell">Segment</th>
                <th class="ui-th">Sources</th>
                <th class="ui-th hidden text-right sm:table-cell">Items, 30 days</th>
                <th class="ui-th hidden text-right md:table-cell">Captured</th>
                <th class="ui-th hidden md:table-cell">Last activity</th>
                <th class="ui-th text-right">Threat</th>
              </tr>
            </thead>
            <tbody>
              @for (c of paged(); track c.id) {
                <tr class="hover:bg-slate-50" [class.opacity-60]="!c.is_active">
                  <td class="ui-td">
                    <p class="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <a [routerLink]="['/competitors', c.id]" class="font-semibold text-slate-800 hover:text-blue-700 hover:underline">{{ c.name }}</a>
                      @if (c.priority === 1) {
                        <span class="chip-blue shrink-0">{{ priorities[1].label }}</span>
                      }
                      @if (!c.is_active) {
                        <span class="chip-neutral shrink-0">paused</span>
                      }
                    </p>
                    @if (c.watch_notes) {
                      <p class="mt-0.5 line-clamp-2 text-[0.7rem] text-slate-500">{{ c.watch_notes }}</p>
                    }
                  </td>
                  <td class="ui-td hidden align-middle text-[0.7rem] text-slate-500 lg:table-cell">{{ c.segment }}</td>
                  <td class="ui-td align-middle whitespace-nowrap">
                    @let h = health(c);
                    @if (!c.sources.length) {
                      <span class="chip-amber">none</span>
                    } @else {
                      <span class="inline-flex items-center gap-1.5 text-[0.7rem]">
                        <span class="h-1.5 w-1.5 rounded-full" [class]="h.failing ? 'bg-red-500' : h.never ? 'bg-slate-300' : 'bg-emerald-500'" aria-hidden="true"></span>
                        {{ c.sources.length }}{{ h.failing ? ' · ' + h.failing + ' failing' : '' }}
                      </span>
                    }
                  </td>
                  <td class="ui-td hidden text-right align-middle tabular-nums sm:table-cell">{{ c.stats.items_30d || '–' }}</td>
                  <td class="ui-td hidden text-right align-middle text-slate-500 tabular-nums md:table-cell">{{ c.stats.items_total || '–' }}</td>
                  <td class="ui-td hidden align-middle text-[0.7rem] whitespace-nowrap text-slate-500 md:table-cell">{{ c.stats.last_item_at | ago }}</td>
                  <td class="ui-td text-right align-middle">
                    <app-threat [value]="c.stats.max_threat_90d" title="Highest item threat, last 90 days" />
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="7" class="ui-td py-12 text-center">
                    @if (!catalog.competitorsLoaded()) {
                      <i class="pi pi-spin pi-spinner text-slate-400" style="font-size: 1rem" role="status" aria-label="Loading"></i>
                    } @else if (catalog.competitors().length) {
                      <span class="text-slate-400">No competitor matches.</span>
                    } @else if (canEdit()) {
                      <p class="text-sm font-semibold text-slate-800">No competitors yet</p>
                      <p class="mt-1 text-slate-500">Ask an AI assistant for the list with their news feeds, paste it back, done.</p>
                      <div class="mt-4 flex flex-wrap justify-center gap-2">
                        <button type="button" class="btn-primary" (click)="aiOpen.set(true)"><i class="pi pi-sparkles" style="font-size: 0.65rem"></i> Add with AI</button>
                        <button type="button" class="btn-secondary" (click)="adding.set(true)">Add manually</button>
                      </div>
                    } @else {
                      <p class="text-slate-500">No competitors yet. Someone with the Marketing role can add them.</p>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-paginator class="border-t border-slate-100" [total]="visible().length" [(page)]="page" [(pageSize)]="pageSize" />
      </section>

      </app-page>

      <app-competitor-form [(open)]="adding" (saved)="created($event)" />
      @if (ctx.selected(); as org) {
        <app-ai-import [(open)]="aiOpen" [orgId]="org.id" [orgName]="org.name" [company]="org.company" (applied)="imported()" />
      }
    }
  `,
})
export class CompetitorsComponent {
  protected readonly catalog = inject(CatalogService);
  protected readonly ctx = inject(OrgContextService);
  private readonly auth = inject(AuthService);
  private readonly orgApi = inject(OrgApi);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly ui = inject(UiStateService);
  protected readonly priorities = PRIORITIES;
  protected readonly health = sourceHealth;
  protected readonly adding = signal(false);
  protected readonly aiOpen = signal(false);
  private readonly aiImport = viewChild(AiImportComponent);

  protected readonly canEdit = computed(() => this.auth.can('sources:write'));
  protected readonly segment = this.ui.persisted('competitors.segment', '');
  protected readonly query = signal('');
  protected readonly page = signal(1);
  protected readonly pageSize = this.ui.persisted('competitors.pageSize', 10);

  protected readonly segmentTabs = computed<SegmentOption[]>(() => segmentOptions(this.catalog.competitors()));
  protected readonly visible = computed(() => {
    const q = this.query().trim().toLowerCase();
    return sortCompetitors(
      this.catalog
        .competitors()
        .filter((c) => !this.segment() || c.segment === this.segment())
        .filter((c) => !q || c.name.toLowerCase().includes(q) || (c.watch_notes ?? '').toLowerCase().includes(q)),
    );
  });
  protected readonly paged = computed(() => pageOf(this.visible(), this.page(), this.pageSize()));

  constructor() {
    this.catalog.reloadCompetitors();
  }

  protected created(c: Competitor): void {
    this.catalog.reloadCompetitors();
    this.router.navigate(['/competitors', c.id]);
  }

  protected exportList(): void {
    const org = this.ctx.selected();
    if (!org) return;
    this.orgApi.exportWatchlist(org.id).subscribe({
      next: (data) => downloadFile(`watchbot-${slug(org.name)}.json`, JSON.stringify(data, null, 2), 'application/json'),
      error: (err) => this.toast.error(apiErrorMessage(err), { title: 'Could not export' }),
    });
  }

  /** A watch-list file goes through the same preview as an AI answer before anything is saved. */
  protected pickFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    file.text().then((text) => {
      this.aiOpen.set(true);
      this.aiImport()?.loadAnswer(text);
    });
  }

  protected imported(): void {
    this.catalog.reloadCompetitors();
    this.ctx.load();
  }
}
