import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { AuthApi, apiErrorMessage } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { AuthCardComponent } from '../../components/auth/auth-card.component';
import { PasswordFieldComponent } from '../../components/auth/password-field.component';

@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, AuthCardComponent, PasswordFieldComponent],
  template: `
    <app-auth-card title="Sign in" subtitle="Use the email and password your WatchBot admin gave you.">
      @if (expired() && !error()) {
        <div class="mb-4 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <i class="pi pi-clock mt-0.5" style="font-size: 0.7rem"></i> Your session ended. Sign in again to continue.
        </div>
      }
      @if (error(); as e) {
        <div class="mb-4 flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700" role="alert">
          <i class="pi pi-exclamation-circle mt-0.5" style="font-size: 0.7rem"></i> {{ e }}
        </div>
      }
      <form class="grid gap-4" (ngSubmit)="submit()">
        <div>
          <label class="field-label" for="email">Email</label>
          <input id="email" name="email" type="email" class="form-input" autocomplete="username" [(ngModel)]="email" />
        </div>
        <div>
          <label class="field-label" for="password">Password</label>
          <app-password-field inputId="password" autocomplete="current-password" [(value)]="password" />
        </div>
        <button type="submit" class="btn-primary h-9 w-full" [disabled]="!email().trim() || !password() || busy()">
          @if (busy()) {
            <i class="pi pi-spin pi-spinner" style="font-size: 0.7rem"></i>
          }
          Sign in
        </button>
      </form>
      <span auth-footer>Forgot your password? Ask a WatchBot admin to reset it.</span>
    </app-auth-card>
  `,
})
export class LoginComponent implements OnInit {
  /** Where to go after signing in (set when a session ran out or a link needed sign-in). */
  readonly returnUrl = input<string | undefined>();
  readonly expired = input<string | undefined>();

  private readonly api = inject(AuthApi);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    // A brand-new install has no accounts yet: create the first admin instead.
    this.api.setupStatus().subscribe((s) => s.needs_setup && this.router.navigateByUrl('/setup'));
  }

  protected submit(): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    this.api.login({ email: this.email().trim(), password: this.password() }).subscribe({
      next: (me) => {
        this.auth.signedInAs(me);
        const target = this.returnUrl();
        if (me.must_change_password) this.router.navigateByUrl('/change-password');
        else this.router.navigateByUrl(target && target.startsWith('/') && this.auth.canVisit(target) ? target : '/');
      },
      error: (err) => {
        this.busy.set(false);
        this.password.set('');
        this.error.set(apiErrorMessage(err));
      },
    });
  }
}
