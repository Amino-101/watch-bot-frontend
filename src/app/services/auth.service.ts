import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { Me, Permission } from '../models/api.models';
import { AuthApi } from './api.service';

/** Pages and the permission each needs. The route guards, the sidebar and "back to the last page"
 *  all read this one list, so a page can't be shown in one place and refused in another. */
export const PAGE_ACCESS: { prefix: string; permission: Permission | null }[] = [
  { prefix: '/brief', permission: 'results:read' },
  { prefix: '/competitors', permission: 'orgs:read' },
  { prefix: '/settings/organization', permission: 'orgs:read' },
  { prefix: '/settings/people', permission: 'orgs:read' },
  { prefix: '/settings/organizations', permission: 'orgs:read' },
  { prefix: '/settings/ai', permission: 'analyst:read' },
  { prefix: '/settings/users', permission: 'users:manage' },
  { prefix: '/settings/activity', permission: 'activity:read' },
  { prefix: '/account', permission: null },
  { prefix: '/guide', permission: null },
];

/** Where each user starts: the first of these they may open. */
const HOME_PAGES = ['/brief', '/competitors', '/guide'];

/** Who is signed in and what they may do. Loaded once at startup (APP_INITIALIZER). */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(AuthApi);
  private readonly router = inject(Router);

  readonly user = signal<Me | null>(null);
  readonly signedIn = computed(() => this.user() !== null);
  private readonly granted = computed(() => new Set(this.user()?.permissions ?? []));

  /** True while the server can't be reached (down, restarting): the app shows a retry screen, not a blank page. */
  readonly unreachable = signal(false);

  /** Resolves with or without a session; never throws. A 401 means "not signed in" (sign-in page);
   *  no answer or a server error means the server is unreachable, and the app keeps retrying. */
  async load(): Promise<void> {
    try {
      this.user.set(await firstValueFrom(this.api.me()));
      this.unreachable.set(false);
    } catch (err) {
      this.user.set(null);
      const status = err instanceof HttpErrorResponse ? err.status : 0;
      this.unreachable.set(status === 0 || status >= 500);
    }
  }

  can(permission: Permission | null): boolean {
    return permission === null || this.granted().has(permission);
  }

  /** May the signed-in user open this URL? Unknown pages are allowed (the router 404s them). */
  canVisit(url: string): boolean {
    const path = url.split(/[?#]/)[0];
    const rule = PAGE_ACCESS.find((p) => path === p.prefix || path.startsWith(p.prefix + '/'));
    return !rule || this.can(rule.permission);
  }

  home(): string {
    return HOME_PAGES.find((p) => this.canVisit(p)) ?? '/guide';
  }

  signedInAs(me: Me): void {
    this.user.set(me);
  }

  /** The session ended elsewhere (expired, revoked, account deactivated). */
  sessionLost(returnUrl?: string): void {
    if (!this.user()) return;
    this.user.set(null);
    this.router.navigate(['/login'], { queryParams: returnUrl ? { returnUrl, expired: 1 } : { expired: 1 } });
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.api.logout());
    } finally {
      this.user.set(null);
      this.router.navigateByUrl('/login');
    }
  }
}
