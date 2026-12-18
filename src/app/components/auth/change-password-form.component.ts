import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { Me } from '../../models/api.models';
import { AuthApi, apiErrorMessage } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { PasswordFieldComponent, passwordOk } from './password-field.component';

/** Current + new + repeat. Used by the forced first change and by the Account page. */
@Component({
  selector: 'app-change-password-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, PasswordFieldComponent],
  template: `
    @if (error(); as e) {
      <div class="mb-4 flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700" role="alert">
        <i class="pi pi-exclamation-circle mt-0.5" style="font-size: 0.7rem"></i> {{ e }}
      </div>
    }
    <form class="grid gap-4" (ngSubmit)="submit()">
      <div>
        <label class="field-label" for="current">{{ temporary() ? 'Temporary password' : 'Current password' }}</label>
        <app-password-field inputId="current" autocomplete="current-password" [(value)]="current" />
      </div>
      <div>
        <label class="field-label" for="next">New password</label>
        <app-password-field inputId="next" autocomplete="new-password" [showRules]="true" [email]="email()" [(value)]="next" />
      </div>
      <div>
        <label class="field-label" for="repeat">Repeat the new password</label>
        <app-password-field inputId="repeat" autocomplete="new-password" [(value)]="repeat" />
        @if (repeat() && repeat() !== next()) {
          <p class="field-hint text-red-600">The two new passwords differ.</p>
        }
      </div>
      <button type="submit" class="btn-primary h-9" [class.w-full]="fullWidth()" [disabled]="!canSubmit()">
        @if (busy()) {
          <i class="pi pi-spin pi-spinner" style="font-size: 0.7rem"></i>
        }
        {{ submitLabel() }}
      </button>
    </form>
  `,
})
export class ChangePasswordFormComponent {
  readonly temporary = input(false);
  readonly fullWidth = input(false);
  readonly submitLabel = input('Change password');
  readonly changed = output<Me>();

  private readonly api = inject(AuthApi);
  private readonly auth = inject(AuthService);
  protected readonly email = computed(() => this.auth.user()?.email ?? '');
  protected readonly current = signal('');
  protected readonly next = signal('');
  protected readonly repeat = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly canSubmit = computed(
    () => !!this.current() && passwordOk(this.next(), this.email()) && this.next() === this.repeat() && !this.busy(),
  );

  protected submit(): void {
    if (!this.canSubmit()) return;
    this.busy.set(true);
    this.error.set(null);
    this.api.changePassword({ current_password: this.current(), new_password: this.next() }).subscribe({
      next: (me) => {
        this.busy.set(false);
        this.current.set('');
        this.next.set('');
        this.repeat.set('');
        this.auth.signedInAs(me);
        this.changed.emit(me);
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(apiErrorMessage(err));
      },
    });
  }
}
