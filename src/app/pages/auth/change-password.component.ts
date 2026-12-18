import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';

import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';
import { AuthCardComponent } from '../../components/auth/auth-card.component';
import { ChangePasswordFormComponent } from '../../components/auth/change-password-form.component';

/** Shown right after signing in with a temporary password; nothing else works until it's done. */
@Component({
  selector: 'app-change-password',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AuthCardComponent, ChangePasswordFormComponent],
  template: `
    <app-auth-card title="Choose your password" subtitle="You signed in with a temporary password. Pick your own to continue.">
      <app-change-password-form [temporary]="true" [fullWidth]="true" submitLabel="Save and continue" (changed)="done()" />
      <span auth-footer>
        Signed in as {{ auth.user()?.email }} ·
        <button type="button" class="font-semibold text-slate-500 underline hover:text-slate-700" (click)="auth.logout()">Sign out</button>
      </span>
    </app-auth-card>
  `,
})
export class ChangePasswordComponent implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  ngOnInit(): void {
    const user = this.auth.user();
    if (!user) this.router.navigateByUrl('/login');
    else if (!user.must_change_password) this.router.navigateByUrl('/account');
  }

  protected done(): void {
    this.toast.success('Welcome to WatchBot.', { title: 'Password saved' });
    this.router.navigateByUrl('/');
  }
}
