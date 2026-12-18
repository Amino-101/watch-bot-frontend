import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { catchError, throwError } from 'rxjs';

import { Permission } from '../models/api.models';
import { AuthService } from './auth.service';
import { ToastService } from './toast.service';
import { UiStateService } from './ui-state.service';

/** Every API call: send the CSRF header, and react to a lost session or a required password change. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return next(req.clone({ setHeaders: { 'X-Requested-With': 'WatchBot' } })).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && !req.url.includes('/auth/')) {
        if (err.status === 401) auth.sessionLost(router.url);
        if (err.status === 403 && err.headers.get('X-Password-Change') === 'required') router.navigateByUrl('/change-password');
      }
      return throwError(() => err);
    }),
  );
};

/** Signed in (and not owing a password change), or off to the sign-in page. */
export const signedInGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const user = auth.user();
  if (!user) return router.createUrlTree(['/login'], { queryParams: state.url !== '/' ? { returnUrl: state.url } : {} });
  if (user.must_change_password) return router.createUrlTree(['/change-password']);
  return true;
};

/** For the sign-in and first-run pages: someone already signed in goes to their home page. */
export const signedOutGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.user() ? inject(Router).parseUrl(auth.home()) : true;
};

/** A page that needs a permission. Without it, the user lands on their home page with a note. */
export const permissionGuard =
  (permission: Permission): CanActivateFn =>
  () => {
    const auth = inject(AuthService);
    if (auth.can(permission)) return true;
    inject(ToastService).warning("Your role doesn't include that page.", { title: 'Not available' });
    return inject(Router).parseUrl(auth.home());
  };

/** "/" goes back to the last page this user had open, if that page still exists and they may open it. */
export const lastPageRedirect = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const last = inject(UiStateService).read<string | null>('lastUrl', null);
  const ok = !!last && last !== '/' && isKnownUrl(router.config, last) && auth.canVisit(last);
  return router.parseUrl(ok ? last : auth.home());
};

/** Unknown addresses (an old bookmark, a page that was renamed) go to the user's home page. */
export const homeRedirect = () => inject(Router).parseUrl(inject(AuthService).home());

/** Does `url` match a page in the route table? Saved URLs from older versions may not: following
 *  one blindly can bounce between redirects and leave a blank screen. */
export function isKnownUrl(config: Routes, url: string): boolean {
  const segments = url.split(/[?#]/)[0].split('/').filter(Boolean);
  const patterns: string[][] = [];
  const walk = (routes: Routes, prefix: string[]): void => {
    for (const r of routes) {
      if (r.path === undefined || r.path === '**') continue;
      const parts = [...prefix, ...r.path.split('/').filter(Boolean)];
      if (r.children) walk(r.children, parts);
      if (r.loadComponent || r.component || (r.redirectTo && r.path !== '')) patterns.push(parts);
    }
  };
  walk(config, []);
  return patterns.some((p) => p.length === segments.length && p.every((part, i) => part.startsWith(':') || part === segments[i]));
}
