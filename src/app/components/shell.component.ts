import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';

import { CatalogService } from '../services/catalog.service';
import { OrgContextService } from '../services/org-context.service';
import { RunStateService } from '../services/run-state.service';
import { LogoComponent } from './logo.component';
import { SidebarComponent } from './sidebar.component';

/** The signed-in layout. Created after sign-in, so its data requests always carry a session;
 *  destroyed on sign-out, so the next user starts clean.
 *
 *  Desktop: the sidebar, and the page. Below `lg` the sidebar becomes a drawer opened from a fixed
 *  top bar. The shell never scrolls: each page (app-page) keeps its header fixed and scrolls only
 *  its body, so no scrollbar runs beside a header. */
@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LogoComponent, RouterOutlet, SidebarComponent],
  host: { '(document:keydown.escape)': 'drawer.set(false)' },
  template: `
    <div class="flex h-dvh overflow-hidden">
      <app-sidebar class="hidden lg:flex" />

      @if (drawer()) {
        <div class="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" tabindex="-1" aria-label="Close menu" class="animate-fade-in absolute inset-0 bg-slate-900/50" (click)="drawer.set(false)"></button>
          <app-sidebar class="animate-drawer-in relative flex h-full w-72 max-w-[85vw]" [mobile]="true" (closeMenu)="drawer.set(false)" />
        </div>
      }

      <div class="flex min-w-0 flex-1 flex-col">
        <!-- Mobile top bar -->
        <header class="flex h-14 shrink-0 items-center gap-3 bg-brand-900 px-3 text-white lg:hidden">
          <button
            type="button"
            class="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-200 hover:bg-white/10"
            aria-label="Open menu"
            [attr.aria-expanded]="drawer()"
            (click)="drawer.set(true)"
          >
            <i class="pi pi-bars" style="font-size: 1rem"></i>
          </button>
          <app-logo class="min-w-0 flex-1" [size]="28" [wordmark]="true" [tagline]="ctx.selected()?.name ?? null" tone="dark" />
        </header>

        <!-- Doesn't scroll itself: each page (app-page) has a fixed header and its own scroll area. -->
        <main class="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
})
export class ShellComponent implements OnInit, OnDestroy {
  protected readonly ctx = inject(OrgContextService);
  private readonly catalog = inject(CatalogService);
  private readonly runs = inject(RunStateService);
  protected readonly drawer = signal(false);

  constructor() {
    // Each navigation closes the mobile menu; a new page (not just a new query) starts at its top.
    let path = '';
    inject(Router)
      .events.pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((e) => {
        this.drawer.set(false);
        const next = e.urlAfterRedirects.split(/[?#]/)[0];
        if (next !== path) document.querySelector('.page-scroll')?.scrollTo({ top: 0 });
        path = next;
      });
    // Pick up an analysis already running for the organization in view (e.g. started in another tab).
    effect(() => {
      const org = this.ctx.selected();
      if (org) untracked(() => this.runs.resume(org.id));
    });
  }

  ngOnInit(): void {
    this.ctx.load();
    this.catalog.load();
  }

  ngOnDestroy(): void {
    this.ctx.reset();
    this.catalog.reset();
  }
}
