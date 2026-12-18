import { DatePipe, JsonPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subject, debounceTime } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { ActivityEvent } from '../../models/api.models';
import { UserApi, apiErrorMessage } from '../../services/api.service';
import { UiStateService } from '../../services/ui-state.service';
import { PaginatorComponent } from '../../components/paginator.component';

const AREAS = [
  { prefix: '', label: 'All' },
  { prefix: 'auth.', label: 'Sign-ins' },
  { prefix: 'user.', label: 'Users' },
  { prefix: 'analyst.', label: 'AI connection' },
  { prefix: 'run.', label: 'Analyses' },
  { prefix: 'org.', label: 'Organizations' },
  { prefix: 'member.', label: 'People' },
];

const ICONS: Record<string, { icon: string; tone: string }> = {
  'auth.login': { icon: 'pi-sign-in', tone: 'bg-slate-100 text-slate-500' },
  'auth.login_failed': { icon: 'pi-times', tone: 'bg-red-50 text-red-500' },
  'auth.locked': { icon: 'pi-lock', tone: 'bg-red-50 text-red-500' },
  'auth.password_changed': { icon: 'pi-key', tone: 'bg-slate-100 text-slate-500' },
  'auth.setup': { icon: 'pi-flag', tone: 'bg-blue-50 text-blue-600' },
  'user.deactivated': { icon: 'pi-ban', tone: 'bg-amber-50 text-amber-600' },
  'user.role_changed': { icon: 'pi-shield', tone: 'bg-amber-50 text-amber-600' },
  'run.started': { icon: 'pi-play', tone: 'bg-blue-50 text-blue-600' },
  'run.cancelled': { icon: 'pi-stop-circle', tone: 'bg-slate-100 text-slate-500' },
  'org.deleted': { icon: 'pi-trash', tone: 'bg-red-50 text-red-500' },
};
const AREA_ICONS: Record<string, { icon: string; tone: string }> = {
  user: { icon: 'pi-user', tone: 'bg-blue-50 text-blue-600' },
  analyst: { icon: 'pi-server', tone: 'bg-blue-50 text-blue-600' },
  run: { icon: 'pi-play-circle', tone: 'bg-blue-50 text-blue-600' },
  org: { icon: 'pi-building', tone: 'bg-slate-100 text-slate-500' },
  member: { icon: 'pi-users', tone: 'bg-slate-100 text-slate-500' },
};

@Component({
  selector: 'app-activity',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, JsonPipe, FormsModule, PaginatorComponent],
  template: `

    @if (error(); as e) {
      <div class="banner-error"><i class="pi pi-exclamation-circle" style="font-size: 0.7rem"></i>{{ e }}</div>
    }

    <section class="card overflow-hidden">
      <div class="card-header flex-wrap">
        <div>
          <p class="card-title">Activity log</p>
          <p class="mt-0.5 text-[0.7rem] text-slate-500">Who did what and when: sign-ins, user and role changes, the AI connection, organizations, people and analyses. Secrets are never recorded.</p>
        </div>
        <div class="relative w-full sm:w-60">
          <i class="pi pi-search absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" style="font-size: 0.65rem"></i>
          <input class="form-input pl-8" placeholder="Search people or events" aria-label="Search the activity log" [ngModel]="query()" (ngModelChange)="search$.next($event)" />
        </div>
      </div>
      <div class="flex flex-wrap gap-1.5 px-5 pb-3">
        @for (a of areas; track a.prefix) {
          <button
            type="button"
            class="rounded-lg px-2.5 py-1 text-xs font-medium transition-colors duration-150"
            [class]="area() === a.prefix ? 'bg-blue-50 font-semibold text-blue-700' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'"
            (click)="setArea(a.prefix)"
          >
            {{ a.label }}
          </button>
        }
      </div>
      <ul class="divide-y divide-slate-100 border-t border-slate-100">
        @for (e of events(); track e.id) {
          <li class="flex items-start gap-3 px-5 py-3">
            <span class="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full" [class]="look(e).tone">
              <i class="pi" [class]="look(e).icon" style="font-size: 0.65rem"></i>
            </span>
            <div class="min-w-0 flex-1">
              <p class="text-xs text-slate-800">{{ e.summary }}</p>
              <p class="mt-0.5 flex flex-wrap items-center gap-x-2 text-[0.65rem] text-slate-400">
                <span class="font-mono">{{ e.action }}</span>
                @if (e.ip) {
                  <span>· {{ e.ip }}</span>
                }
                @if (e.details) {
                  <button type="button" class="font-semibold text-blue-600 hover:underline" (click)="toggle(e.id)">{{ open() === e.id ? 'Hide details' : 'Details' }}</button>
                }
              </p>
              @if (open() === e.id && e.details) {
                <pre class="mt-2 overflow-x-auto rounded-lg bg-slate-50 p-2.5 font-mono text-[0.65rem] text-slate-600">{{ e.details | json }}</pre>
              }
            </div>
            <time class="shrink-0 text-[0.7rem] whitespace-nowrap text-slate-500" [attr.datetime]="e.created_at" [title]="e.created_at | date: 'medium'">
              {{ e.created_at | date: 'd MMM, HH:mm' }}
            </time>
          </li>
        } @empty {
          <li class="px-5 py-10 text-center text-xs text-slate-400">{{ loading() ? 'Loading…' : 'Nothing recorded yet for this filter.' }}</li>
        }
      </ul>
      @if (total()) {
        <app-paginator class="border-t border-slate-100" [total]="total()" [(page)]="page" [(pageSize)]="pageSize" />
      }
    </section>
  `,
})
export class ActivityComponent {
  private readonly api = inject(UserApi);
  protected readonly areas = AREAS;

  protected readonly area = signal('');
  protected readonly query = signal('');
  protected readonly page = signal(1);
  protected readonly pageSize = inject(UiStateService).persisted('activity.pageSize', 25);
  protected readonly events = signal<ActivityEvent[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly open = signal<string | null>(null);
  protected readonly search$ = new Subject<string>();

  constructor() {
    this.search$.pipe(debounceTime(300), takeUntilDestroyed()).subscribe((q) => {
      this.query.set(q);
      this.page.set(1);
    });
    // The server filters and pages, so the log can grow without slowing the page.
    effect(() => {
      const params = {
        limit: this.pageSize(),
        offset: (this.page() - 1) * this.pageSize(),
        action: this.area() || undefined,
        q: this.query().trim() || undefined,
      };
      untracked(() => this.fetch(params));
    });
  }

  private fetch(params: { limit: number; offset: number; action?: string; q?: string }): void {
    this.loading.set(true);
    this.api.activity(params).subscribe({
      next: (res) => {
        this.events.set(res.items);
        this.total.set(res.total);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(apiErrorMessage(err));
      },
    });
  }

  protected setArea(prefix: string): void {
    this.area.set(prefix);
    this.page.set(1);
  }

  protected toggle(id: string): void {
    this.open.set(this.open() === id ? null : id);
  }

  protected look(e: ActivityEvent): { icon: string; tone: string } {
    return ICONS[e.action] ?? AREA_ICONS[e.action.split('.')[0]] ?? { icon: 'pi-circle', tone: 'bg-slate-100 text-slate-500' };
  }
}
