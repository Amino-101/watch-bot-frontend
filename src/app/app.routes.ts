import { Routes } from '@angular/router';

import { firstSettingsTab } from './pages/settings/settings.tabs';
import { homeRedirect, lastPageRedirect, permissionGuard, signedInGuard, signedOutGuard } from './services/auth.guards';

/**
 * Sign-in pages live outside the app shell. Everything inside the shell needs a signed-in user,
 * and each page also needs the permission listed in PAGE_ACCESS (services/auth.service.ts),
 * which the sidebar reads too.
 */
export const routes: Routes = [
  {
    path: 'login',
    title: 'Sign in · WatchBot',
    canActivate: [signedOutGuard],
    loadComponent: () => import('./pages/auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'setup',
    title: 'Set up WatchBot',
    canActivate: [signedOutGuard],
    loadComponent: () => import('./pages/auth/setup.component').then((m) => m.SetupComponent),
  },
  {
    path: 'change-password',
    title: 'Choose your password · WatchBot',
    loadComponent: () => import('./pages/auth/change-password.component').then((m) => m.ChangePasswordComponent),
  },
  {
    path: '',
    canActivate: [signedInGuard],
    canActivateChild: [signedInGuard],
    loadComponent: () => import('./components/shell.component').then((m) => m.ShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: lastPageRedirect },
      {
        path: 'brief',
        title: 'Brief · WatchBot',
        canActivate: [permissionGuard('results:read')],
        loadComponent: () => import('./pages/brief/brief.component').then((m) => m.BriefComponent),
      },
      {
        path: 'brief/:id',
        title: 'Brief · WatchBot',
        canActivate: [permissionGuard('results:read')],
        loadComponent: () => import('./pages/brief/brief.component').then((m) => m.BriefComponent),
      },
      {
        path: 'competitors',
        title: 'Competitors · WatchBot',
        canActivate: [permissionGuard('orgs:read')],
        loadComponent: () => import('./pages/competitors/competitors.component').then((m) => m.CompetitorsComponent),
      },
      {
        path: 'competitors/:id',
        title: 'Competitor · WatchBot',
        canActivate: [permissionGuard('orgs:read')],
        loadComponent: () => import('./pages/competitors/competitor-detail.component').then((m) => m.CompetitorDetailComponent),
      },
      {
        path: 'settings',
        loadComponent: () => import('./pages/settings/settings.component').then((m) => m.SettingsComponent),
        children: [
          { path: '', pathMatch: 'full', redirectTo: firstSettingsTab },
          {
            path: 'organization',
            title: 'Organization · Settings · WatchBot',
            canActivate: [permissionGuard('orgs:read')],
            loadComponent: () => import('./pages/settings/organization.component').then((m) => m.OrganizationSettingsComponent),
          },
          {
            path: 'people',
            title: 'People · Settings · WatchBot',
            canActivate: [permissionGuard('orgs:read')],
            loadComponent: () => import('./pages/settings/people.component').then((m) => m.PeopleComponent),
          },
          {
            path: 'ai',
            title: 'AI connection · Settings · WatchBot',
            canActivate: [permissionGuard('analyst:read')],
            loadComponent: () => import('./pages/settings/connection.component').then((m) => m.ConnectionComponent),
          },
          {
            path: 'users',
            title: 'Users · Settings · WatchBot',
            canActivate: [permissionGuard('users:manage')],
            loadComponent: () => import('./pages/admin/users.component').then((m) => m.UsersComponent),
          },
          {
            path: 'activity',
            title: 'Activity · Settings · WatchBot',
            canActivate: [permissionGuard('activity:read')],
            loadComponent: () => import('./pages/admin/activity.component').then((m) => m.ActivityComponent),
          },
          {
            path: 'organizations',
            title: 'Organizations · Settings · WatchBot',
            canActivate: [permissionGuard('orgs:read')],
            loadComponent: () => import('./pages/settings/organizations.component').then((m) => m.OrganizationsComponent),
          },
        ],
      },
      {
        path: 'account',
        title: 'Account · WatchBot',
        loadComponent: () => import('./pages/auth/account.component').then((m) => m.AccountComponent),
      },
      {
        path: 'guide',
        title: 'How it works · WatchBot',
        loadComponent: () => import('./pages/guide.component').then((m) => m.GuideComponent),
      },
      // Addresses from earlier versions, so bookmarks and saved "last page" links still land somewhere useful.
      { path: 'run', redirectTo: 'brief' },
      { path: 'briefs', redirectTo: 'brief' },
      { path: 'briefs/:id', redirectTo: 'brief/:id' },
      { path: 'orgs/profile', redirectTo: 'settings/organization' },
      { path: 'orgs/new', redirectTo: 'settings/organizations' },
      { path: 'connection', redirectTo: 'settings/ai' },
      { path: '**', redirectTo: homeRedirect },
    ],
  },
];
