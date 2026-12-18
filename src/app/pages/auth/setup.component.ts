import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { AuthApi, apiErrorMessage } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';
import { AuthCardComponent } from '../../components/auth/auth-card.component';
import { PasswordFieldComponent, passwordOk } from '../../components/auth/password-field.component';

/** First run only: creates the first admin. The server refuses once any account exists. */
@Component({
  selector: 'app-setup',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, AuthCardComponent, PasswordFieldComponent],
  template: `
    <app-auth-card
      title="Create the first admin account"
      subtitle="Create the first admin account. It can add everyone else and choose who sees what, and it owns the organizations already set up here."
    >
      @if (error(); as e) {
        <div class="mb-4 flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700" role="alert">
          <i class="pi pi-exclamation-circle mt-0.5" style="font-size: 0.7rem"></i> {{ e }}
        </div>
      }
      <form class="grid gap-4" (ngSubmit)="submit()">
        <div>
          <label class="field-label" for="name">Your name</label>
          <input id="name" name="name" class="form-input" autocomplete="name" [(ngModel)]="name" />
        </div>
        <div>
          <label class="field-label" for="email">Work email</label>
          <input id="email" name="email" type="email" class="form-input" autocomplete="username" [(ngModel)]="email" />
        </div>
        <div>
          <label class="field-label" for="password">Password</label>
          <app-password-field inputId="password" autocomplete="new-password" [showRules]="true" [email]="email()" [(value)]="password" />
        </div>
        <button type="submit" class="btn-primary h-9 w-full" [disabled]="!canSubmit()">
          @if (busy()) {
            <i class="pi pi-spin pi-spinner" style="font-size: 0.7rem"></i>
          }
          Create admin and sign in
        </button>
      </form>
      <span auth-footer>Your existing organizations, competitors and briefs are kept.</span>
    </app-auth-card>
  `,
})
export class SetupComponent implements OnInit {
  private readonly api = inject(AuthApi);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly name = signal('');
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly canSubmit = computed(
    () => !!this.name().trim() && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(this.email().trim()) && passwordOk(this.password(), this.email()) && !this.busy(),
  );

  ngOnInit(): void {
    this.api.setupStatus().subscribe((s) => !s.needs_setup && this.router.navigateByUrl('/login'));
  }

  protected submit(): void {
    if (!this.canSubmit()) return;
    this.busy.set(true);
    this.error.set(null);
    this.api.setup({ full_name: this.name().trim(), email: this.email().trim(), password: this.password() }).subscribe({
      next: (me) => {
        this.auth.signedInAs(me);
        this.toast.success('Add your team under Settings → Users.', { title: 'WatchBot is set up' });
        this.router.navigateByUrl('/');
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(apiErrorMessage(err));
      },
    });
  }
}
