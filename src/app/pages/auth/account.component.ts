import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { ROLE_DESCRIPTIONS, ROLE_LABELS } from '../../content/labels';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';
import { PageComponent } from '../../components/page.component';
import { ChangePasswordFormComponent } from '../../components/auth/change-password-form.component';

@Component({
  selector: 'app-account',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, PageComponent, ChangePasswordFormComponent],
  template: `
    <app-page title="Account" subtitle="Your profile, role and password." icon="pi-user">

    @if (auth.user(); as user) {
      <div class="grid gap-5 lg:grid-cols-[1fr_1.2fr]">
        <section class="card p-5">
          <div class="flex items-center gap-3">
            <span class="flex h-11 w-11 items-center justify-center rounded-full bg-brand-900 text-sm font-semibold text-white">{{ initials() }}</span>
            <div class="min-w-0">
              <p class="truncate text-sm font-semibold text-slate-900">{{ user.full_name }}</p>
              <p class="truncate text-xs text-slate-500">{{ user.email }}</p>
            </div>
          </div>
          <dl class="mt-5 grid gap-3 text-xs">
            <div>
              <dt class="mini-caps mb-1">Role</dt>
              <dd>
                <span class="chip-blue">{{ roleLabels[user.role] }}</span>
                <p class="mt-1.5 leading-relaxed text-slate-500">{{ roleDescriptions[user.role] }}</p>
              </dd>
            </div>
            <div>
              <dt class="mini-caps mb-1">Last sign-in</dt>
              <dd class="text-slate-700">{{ user.last_login_at ? (user.last_login_at | date: 'd MMM y, HH:mm') : '—' }}</dd>
            </div>
            <div>
              <dt class="mini-caps mb-1">Member since</dt>
              <dd class="text-slate-700">{{ user.created_at | date: 'd MMM y' }}</dd>
            </div>
          </dl>
          <p class="mt-5 text-[0.7rem] leading-relaxed text-slate-400">Your name, email and role are managed by an admin.</p>
        </section>

        <section class="card p-5">
          <p class="card-title">Change password</p>
          <p class="mt-0.5 mb-4 text-[0.7rem] text-slate-500">Other browsers signed in to your account are signed out when you change it.</p>
          <app-change-password-form (changed)="changed()" />
        </section>
      </div>
    }
    </app-page>
  `,
})
export class AccountComponent {
  protected readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  protected readonly roleLabels = ROLE_LABELS;
  protected readonly roleDescriptions = ROLE_DESCRIPTIONS;
  protected readonly initials = computed(() =>
    (this.auth.user()?.full_name ?? '?')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]!.toUpperCase())
      .join(''),
  );

  protected changed(): void {
    this.toast.success('Other browsers signed in to your account were signed out.', { title: 'Password changed' });
  }
}
