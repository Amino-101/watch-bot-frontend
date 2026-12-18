import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, NavigationError, Router, RouterOutlet } from '@angular/router';

import { ConfirmDialogComponent } from './components/confirm-dialog.component';
import { ServerStatusComponent } from './components/server-status.component';
import { ToastsComponent } from './components/toasts.component';
import { AuthService } from './services/auth.service';
import { UiStateService } from './services/ui-state.service';

/** Pages not worth returning to on the next visit. */
const NOT_REMEMBERED = ['/login', '/setup', '/change-password'];
/** Seconds between attempts to reach the server, growing up to the last value. */
const RETRY_STEPS = [2, 3, 5, 8, 13, 20];

/**
 * Just the outlet (the signed-in layout is ShellComponent), plus the two states that must never
 * end in a blank page: the server can't be reached (a retry screen), and a page's code failed to
 * load after an update (a reload banner).
 */
@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, ConfirmDialogComponent, ServerStatusComponent, ToastsComponent],
  template: `
    @if (auth.unreachable()) {
      <app-server-status appName="WatchBot" [retryIn]="retryIn()" (retry)="retryNow()" />
    } @else {
      <router-outlet />
    }
    @if (pageFailed()) {
      <div class="fixed inset-x-0 top-0 z-[60] flex justify-center p-3" role="alert">
        <div class="flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          <i class="pi pi-refresh" style="font-size: 0.75rem"></i>
          <span>This page couldn't load. WatchBot may have been updated.</span>
          <button type="button" class="btn-primary px-3 py-1.5" (click)="reload()">Reload</button>
          <button type="button" class="btn-icon" aria-label="Dismiss" (click)="pageFailed.set(false)">
            <i class="pi pi-times" style="font-size: 0.6rem"></i>
          </button>
        </div>
      </div>
    }
    <app-confirm-dialog />
    <app-toasts />
  `,
})
export class AppComponent implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly ui = inject(UiStateService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly retryIn = signal(0);
  protected readonly pageFailed = signal(false);
  private attempt = 0;
  private timer: ReturnType<typeof setInterval> | null = null;

  ngOnInit(): void {
    this.router.events.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((e) => {
      if (e instanceof NavigationEnd) {
        // Remember the current page for this user's next visit.
        const url = e.urlAfterRedirects;
        if (this.auth.signedIn() && url !== '/' && !NOT_REMEMBERED.some((p) => url.startsWith(p))) this.ui.write('lastUrl', url);
      }
      if (e instanceof NavigationError) this.pageFailed.set(true);
    });
    if (this.auth.unreachable()) this.scheduleRetry();
    this.destroyRef.onDestroy(() => this.stopTimer());
  }

  protected retryNow(): void {
    this.stopTimer();
    this.retryIn.set(0);
    this.auth.load().then(() => {
      if (this.auth.unreachable()) {
        this.scheduleRetry();
        return;
      }
      this.attempt = 0;
      // The first navigation ran without a server (and was sent to the sign-in page); go back to
      // the page the user opened, now that we know whether they are signed in.
      const returnUrl = new URLSearchParams(location.search).get('returnUrl');
      const opened = location.pathname.startsWith('/login') ? (returnUrl ?? '/') : location.pathname + location.search;
      this.router.navigateByUrl(this.auth.signedIn() ? opened : location.pathname.startsWith('/login') ? location.pathname + location.search : '/login');
    });
  }

  protected reload(): void {
    location.reload();
  }

  private scheduleRetry(): void {
    let left = RETRY_STEPS[Math.min(this.attempt++, RETRY_STEPS.length - 1)];
    this.retryIn.set(left);
    this.timer = setInterval(() => {
      left -= 1;
      this.retryIn.set(Math.max(left, 0));
      if (left <= 0) this.retryNow();
    }, 1000);
  }

  private stopTimer(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
