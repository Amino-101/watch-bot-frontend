import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';

import { PageComponent } from '../../components/page.component';
import { SegmentedComponent } from '../../components/segmented.component';
import { AuthService } from '../../services/auth.service';
import { OrgContextService } from '../../services/org-context.service';
import { SETTINGS_TABS } from './settings.tabs';

/** One Settings page: a fixed header with the tabs this user may open, and the open tab below. */
@Component({
  selector: 'app-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageComponent, RouterOutlet, SegmentedComponent],
  template: `
    <app-page title="Settings" [subtitle]="subtitle()" icon="pi-cog">
      <nav toolbar aria-label="Settings sections">
        <app-segmented ariaLabel="Settings sections" size="md" memoryKey="settings-tabs" [options]="tabs()" [value]="active()" (valueChange)="go($event)" />
      </nav>
      <router-outlet />
    </app-page>
  `,
})
export class SettingsComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly ctx = inject(OrgContextService);

  protected readonly tabs = computed(() => SETTINGS_TABS.filter((t) => this.auth.can(t.permission)).map((t) => ({ value: t.path, label: t.label, icon: t.icon })));
  protected readonly active = signal(this.tabOf(this.router.url));
  /** Organization tabs say which organization they change; the app-wide ones say so too. */
  protected readonly subtitle = computed(() => {
    const tab = this.active();
    const org = this.ctx.selected()?.name;
    if (['organization', 'people'].includes(tab)) return org ? `For ${org}.` : '';
    if (tab === 'organizations') return 'Every organization you work on.';
    return 'App-wide: shared by every organization.';
  });

  constructor() {
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((e) => this.active.set(this.tabOf(e.urlAfterRedirects)));
  }

  protected go(tab: string | null): void {
    if (tab && tab !== this.active()) this.router.navigate(['/settings', tab]);
  }

  private tabOf(url: string): string {
    return url.split(/[?#]/)[0].split('/')[2] ?? '';
  }
}
