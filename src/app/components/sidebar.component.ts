import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';

import { ROLE_LABELS } from '../content/labels';
import { Organization, isActiveStatus } from '../models/api.models';
import { AuthService } from '../services/auth.service';
import { CatalogService } from '../services/catalog.service';
import { OrgContextService } from '../services/org-context.service';
import { RunStateService } from '../services/run-state.service';
import { LogoComponent } from './logo.component';

const COLLAPSED_KEY = 'watchbot.sidebarCollapsed';

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

const ACTIVE = 'bg-white/10 font-semibold text-white';
const INACTIVE = 'text-slate-300 hover:bg-white/5 hover:text-white';

const NAV = [
  { path: '/brief', label: 'Brief', icon: 'pi-file' },
  { path: '/competitors', label: 'Competitors', icon: 'pi-users' },
];
const SETTINGS_PAGES = ['/settings/organization', '/settings/ai', '/settings/users', '/settings/activity'];

/** First letters of up to two words, for avatars. */
function initialsOf(text: string): string {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');
}

@Component({
  selector: 'app-sidebar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LogoComponent, RouterLink, RouterLinkActive],
  host: {
    class: 'shrink-0',
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'closeMenus()',
  },
  template: `
    <aside class="flex h-full w-full flex-col bg-brand-900 text-slate-100 transition-[width] duration-300" [class]="isCollapsed() ? 'lg:w-16' : 'lg:w-64'">
      <!-- Header -->
      <div class="flex h-16 shrink-0 items-center gap-2.5" [class]="isCollapsed() ? 'justify-center px-2' : 'px-4'">
        @if (!isCollapsed()) {
          <app-logo class="min-w-0 flex-1" [size]="32" [wordmark]="true" tone="dark" />
        }
        @if (mobile()) {
          <button type="button" class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-300 hover:bg-white/10 hover:text-white" aria-label="Close menu" (click)="closeMenu.emit()">
            <i class="pi pi-times" style="font-size: 0.8rem"></i>
          </button>
        } @else {
          <button
            type="button"
            class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-300 hover:bg-white/10 hover:text-white"
            [attr.aria-label]="isCollapsed() ? 'Expand sidebar' : 'Collapse sidebar'"
            (click)="toggle()"
          >
            <i class="pi" [class]="isCollapsed() ? 'pi-angle-right' : 'pi-angle-left'" style="font-size: 0.8rem"></i>
          </button>
        }
      </div>

      <!-- Organization switcher -->
      <div class="relative shrink-0 pb-3" [class]="isCollapsed() ? 'px-2' : 'px-3'" data-org-switcher>
        @if (!isCollapsed()) {
          <p class="mb-1.5 px-1 text-[0.6rem] font-bold tracking-widest text-slate-400 uppercase">Organization</p>
        }
        @if (ctx.selected(); as org) {
          <button
            type="button"
            class="flex w-full items-center gap-2.5 rounded-lg bg-white/[0.06] text-left outline outline-white/10 transition-colors duration-150 hover:bg-white/10"
            [class]="isCollapsed() ? 'justify-center p-1.5' : 'px-2.5 py-2'"
            [attr.aria-expanded]="orgOpen()"
            aria-haspopup="listbox"
            [title]="isCollapsed() ? org.name : ''"
            (click)="orgOpen.set(!orgOpen()); menuOpen.set(false)"
          >
            <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-blue-500/90 text-[0.65rem] font-bold text-white">{{ initials(org.name) }}</span>
            @if (!isCollapsed()) {
              <span class="min-w-0 flex-1 leading-tight">
                <span class="block truncate text-xs font-semibold text-white">{{ org.name }}</span>
                <span class="block truncate text-[0.65rem] text-slate-400">Company: {{ org.company }}</span>
              </span>
              <i class="pi pi-sort text-slate-400" style="font-size: 0.6rem"></i>
            }
          </button>
        } @else if (ctx.loaded() && !isCollapsed()) {
          @if (canEditOrgs()) {
            <a routerLink="/settings/organizations" [queryParams]="{ new: 1 }" class="block rounded-lg bg-white/5 px-3 py-2 text-center text-xs text-slate-300 hover:bg-white/10 hover:text-white">
              Create your first organization
            </a>
          } @else {
            <p class="rounded-lg bg-white/5 px-3 py-2 text-center text-xs text-slate-400">No organizations yet</p>
          }
        }

        @if (orgOpen()) {
          <div
            class="animate-modal-in absolute z-40 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-700"
            [class]="isCollapsed() ? 'top-0 left-full ml-2' : 'top-full right-3 left-3 mt-1.5 w-auto'"
            role="listbox"
            aria-label="Switch organization"
          >
            <p class="px-3 pt-3 pb-1.5 text-[0.6rem] font-bold tracking-widest text-slate-400 uppercase">Switch organization</p>
            <div class="max-h-64 overflow-y-auto px-1.5 pb-1.5 [scrollbar-width:thin]">
              @for (o of ctx.orgs(); track o.id) {
                <button
                  type="button"
                  role="option"
                  [attr.aria-selected]="o.id === ctx.selected()?.id"
                  class="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition-colors duration-150"
                  [class]="o.id === ctx.selected()?.id ? 'bg-blue-50' : 'hover:bg-slate-50'"
                  (click)="chooseOrg(o)"
                >
                  <span
                    class="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[0.65rem] font-bold"
                    [class]="o.id === ctx.selected()?.id ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'"
                    >{{ initials(o.name) }}</span
                  >
                  <span class="min-w-0 flex-1 leading-tight">
                    <span class="block truncate text-xs font-semibold" [class]="o.id === ctx.selected()?.id ? 'text-blue-700' : 'text-slate-800'">{{ o.name }}</span>
                    <span class="block truncate text-[0.65rem] text-slate-400">{{ o.company }}</span>
                  </span>
                  @if (o.id === ctx.selected()?.id) {
                    <i class="pi pi-check text-blue-600" style="font-size: 0.7rem"></i>
                  }
                </button>
              }
            </div>
            @if (canEditOrgs()) {
              <div class="grid gap-0.5 border-t border-slate-100 p-1.5">
                <a routerLink="/settings/organization" class="flex items-center gap-2.5 rounded-lg px-2 py-2 text-xs text-slate-600 hover:bg-slate-50" (click)="orgOpen.set(false)">
                  <i class="pi pi-pencil w-7 text-center text-slate-400" style="font-size: 0.7rem"></i> Edit company profile
                </a>
                <a routerLink="/settings/organizations" [queryParams]="{ new: 1 }" class="flex items-center gap-2.5 rounded-lg px-2 py-2 text-xs font-semibold text-blue-600 hover:bg-blue-50" (click)="orgOpen.set(false)">
                  <i class="pi pi-plus w-7 text-center" style="font-size: 0.7rem"></i> New organization
                </a>
              </div>
            }
          </div>
        }
      </div>

      <div class="mx-4 shrink-0 border-t border-white/10"></div>

      <!-- Nav: only the pages this role can open -->
      <nav class="flex-1 overflow-y-auto py-3" [class]="isCollapsed() ? 'px-2' : 'px-3'" aria-label="Main">
        @if (!isCollapsed()) {
          <p class="mb-1.5 px-2 text-[0.6rem] font-bold tracking-widest text-slate-400 uppercase">Workspace</p>
        }
        <ul class="space-y-1">
          @for (item of nav(); track item.path) {
            <li>
              <a
                [routerLink]="item.path"
                routerLinkActive
                #rla="routerLinkActive"
                class="flex items-center gap-3 rounded-lg py-2.5 text-sm transition-colors duration-150"
                [class]="(rla.isActive ? active : inactive) + (isCollapsed() ? ' justify-center px-2' : ' px-3')"
                [title]="isCollapsed() ? item.label : ''"
              >
                <i class="pi w-4 text-center" [class]="item.icon" style="font-size: 0.9rem"></i>
                @if (!isCollapsed()) {
                  <span class="truncate">{{ item.label }}</span>
                }
              </a>
            </li>
          }
        </ul>
      </nav>

      <!-- Live analysis -->
      @if (run(); as s) {
        <a
          [routerLink]="s.status === 'completed' ? ['/brief', s.id] : '/brief'"
          class="mb-3 block shrink-0 rounded-lg bg-white/5 p-2.5 text-[0.7rem] text-slate-300 hover:bg-white/10"
          [class]="isCollapsed() ? 'mx-2' : 'mx-3'"
          [title]="isCollapsed() ? phase() : ''"
          [attr.aria-label]="'Analysis: ' + phase()"
        >
          @if (isCollapsed()) {
            <i class="pi block text-center" [class]="live(s.status) ? 'pi-spin pi-spinner' : 'pi-check'" style="font-size: 0.75rem"></i>
          } @else {
            <div class="mb-1.5 flex items-center gap-1.5">
              <i class="pi" [class]="live(s.status) ? 'pi-spin pi-spinner' : 'pi-check'" style="font-size: 0.6rem"></i>
              <span class="font-semibold text-white">{{ phase() }}</span>
            </div>
            <div class="h-1 overflow-hidden rounded-full bg-white/10" role="progressbar" [attr.aria-valuenow]="progress()" aria-valuemin="0" aria-valuemax="100">
              <div class="h-full rounded-full bg-blue-400 transition-all duration-500" [style.width.%]="progress()"></div>
            </div>
          }
        </a>
      }

      @if ((ctx.error() || catalog.error()) && !isCollapsed()) {
        <div class="mx-3 mb-3 rounded-lg bg-red-500/15 p-2.5 text-[0.7rem] text-red-200">
          <i class="pi pi-exclamation-triangle mr-1" style="font-size: 0.65rem"></i>{{ ctx.error() || catalog.error() }}
        </div>
      }

      <!-- Footer: settings, then who is signed in -->
      <div class="shrink-0 border-t border-white/10 py-3" [class]="isCollapsed() ? 'px-2' : 'px-3'">
        @if (settingsPath(); as path) {
          <a
            [routerLink]="path"
            class="mb-3 flex items-center gap-3 rounded-lg py-2.5 text-sm transition-colors duration-150"
            [class]="(onSettings() ? active : inactive) + (isCollapsed() ? ' justify-center px-2' : ' px-3')"
            [title]="isCollapsed() ? 'Settings' : ''"
          >
            <i class="pi pi-cog w-4 text-center" style="font-size: 0.9rem"></i>
            @if (!isCollapsed()) {
              <span>Settings</span>
            }
          </a>
        }

        @if (auth.user(); as user) {
          <div class="relative">
            @if (menuOpen()) {
              <div
                class="animate-modal-in absolute bottom-full z-40 mb-2 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-700"
                [class]="isCollapsed() ? 'left-0' : 'right-0 left-0 w-auto'"
                role="menu"
              >
                <div class="flex items-center gap-2.5 border-b border-slate-100 px-3 py-3">
                  <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[0.7rem] font-semibold text-blue-700">{{ initials(user.full_name) }}</span>
                  <div class="min-w-0">
                    <p class="truncate text-xs font-semibold text-slate-800">{{ user.full_name }}</p>
                    <p class="truncate text-[0.7rem] text-slate-500">{{ user.email }}</p>
                  </div>
                </div>
                <div class="grid gap-0.5 p-1.5">
                  <a routerLink="/account" role="menuitem" class="flex items-center gap-2.5 rounded-lg px-2 py-2 text-xs hover:bg-slate-50" (click)="menuOpen.set(false)">
                    <i class="pi pi-user w-4 text-center text-slate-400" style="font-size: 0.75rem"></i> Account and password
                  </a>
                  <a routerLink="/guide" role="menuitem" class="flex items-center gap-2.5 rounded-lg px-2 py-2 text-xs hover:bg-slate-50" (click)="menuOpen.set(false)">
                    <i class="pi pi-question-circle w-4 text-center text-slate-400" style="font-size: 0.75rem"></i> How it works
                  </a>
                </div>
                <div class="border-t border-slate-100 p-1.5">
                  <button type="button" role="menuitem" class="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-xs text-red-600 hover:bg-red-50" (click)="signOut()">
                    <i class="pi pi-sign-out w-4 text-center" style="font-size: 0.75rem"></i> Sign out
                  </button>
                </div>
              </div>
            }
            <button
              type="button"
              class="flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left transition-colors duration-150 hover:bg-white/5"
              [class]="(isCollapsed() ? 'justify-center' : '') + (menuOpen() ? ' bg-white/5' : '')"
              [attr.aria-expanded]="menuOpen()"
              aria-haspopup="menu"
              [title]="isCollapsed() ? user.full_name : ''"
              (click)="menuOpen.set(!menuOpen()); orgOpen.set(false)"
            >
              <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-[0.7rem] font-semibold text-white">{{ initials(user.full_name) }}</span>
              @if (!isCollapsed()) {
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-xs font-semibold text-white">{{ user.full_name }}</span>
                  <span class="block truncate text-[0.65rem] text-slate-400">{{ roleLabel() }}</span>
                </span>
                <i class="pi pi-ellipsis-v text-slate-400" style="font-size: 0.7rem"></i>
              }
            </button>
          </div>
        }
      </div>
    </aside>
  `,
})
export class SidebarComponent {
  protected readonly ctx = inject(OrgContextService);
  protected readonly catalog = inject(CatalogService);
  protected readonly auth = inject(AuthService);
  private readonly runState = inject(RunStateService);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Drawer mode on small screens: never collapsed, with a close button. */
  readonly mobile = input(false);
  readonly closeMenu = output<void>();

  protected readonly active = ACTIVE;
  protected readonly inactive = INACTIVE;
  private readonly collapsed = signal(readCollapsed());
  protected readonly isCollapsed = computed(() => this.collapsed() && !this.mobile());
  protected readonly menuOpen = signal(false);
  protected readonly orgOpen = signal(false);
  protected readonly nav = computed(() => NAV.filter((item) => this.auth.signedIn() && this.auth.canVisit(item.path)));
  protected readonly canEditOrgs = computed(() => this.auth.can('orgs:write'));
  /** Settings opens on the first tab this role may see; hidden when it may see none. */
  protected readonly settingsPath = computed(() => (this.auth.signedIn() ? (SETTINGS_PAGES.find((p) => this.auth.canVisit(p)) ?? null) : null));
  /** Any settings tab counts as "on Settings" for the highlight. */
  protected readonly onSettings = signal(this.router.url.startsWith('/settings'));
  protected readonly roleLabel = computed(() => ROLE_LABELS[this.auth.user()?.role ?? 'executive']);
  protected readonly initials = initialsOf;
  protected readonly run = this.runState.current;
  protected readonly phase = this.runState.phaseLabel;
  protected readonly progress = this.runState.progress;
  protected readonly live = isActiveStatus;

  constructor() {
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((e) => {
        this.onSettings.set(e.urlAfterRedirects.startsWith('/settings'));
        this.closeMenus();
      });
  }

  protected toggle(): void {
    this.collapsed.update((c) => !c);
    this.closeMenus();
    try {
      localStorage.setItem(COLLAPSED_KEY, this.collapsed() ? '1' : '0');
    } catch {
      /* storage unavailable: state just won't persist */
    }
  }

  protected chooseOrg(org: Organization): void {
    this.orgOpen.set(false);
    if (org.id === this.ctx.selected()?.id) return;
    this.ctx.select(org.id);
    // Brief and competitor pages belong to one organization; leave them when switching.
    if (/^\/(brief|competitors)\/./.test(this.router.url)) this.router.navigateByUrl(this.router.url.startsWith('/brief') ? '/brief' : '/competitors');
    if (this.mobile()) this.closeMenu.emit();
  }

  protected signOut(): void {
    this.menuOpen.set(false);
    this.auth.logout();
  }

  protected closeMenus(): void {
    this.menuOpen.set(false);
    this.orgOpen.set(false);
  }

  protected onDocumentClick(event: MouseEvent): void {
    if ((this.menuOpen() || this.orgOpen()) && !this.host.nativeElement.contains(event.target as Node)) this.closeMenus();
  }
}
