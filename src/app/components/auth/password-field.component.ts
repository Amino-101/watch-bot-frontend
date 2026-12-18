import { ChangeDetectionStrategy, Component, computed, input, model, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

/** The password rules shown while typing; the server enforces the same ones. */
export function passwordChecks(password: string, email = ''): { label: string; ok: boolean }[] {
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(password)).length;
  const name = email.split('@')[0]?.toLowerCase() ?? '';
  return [
    { label: 'At least 10 characters', ok: password.length >= 10 },
    { label: '3 of: lowercase, uppercase, digit, symbol', ok: kinds >= 3 },
    { label: 'Not your email name', ok: !name || !password.toLowerCase().includes(name) },
  ];
}

/** Password input with a show/hide toggle and, for new passwords, the live rule checklist. */
@Component({
  selector: 'app-password-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  template: `
    <div class="relative">
      <input
        class="form-input pr-9"
        [type]="visible() ? 'text' : 'password'"
        [id]="inputId()"
        [name]="inputId()"
        [attr.autocomplete]="autocomplete()"
        [placeholder]="placeholder()"
        [ngModel]="value()"
        (ngModelChange)="value.set($event)"
      />
      <button
        type="button"
        class="absolute top-1/2 right-1 btn-icon h-7 w-7 -translate-y-1/2"
        [attr.aria-label]="visible() ? 'Hide password' : 'Show password'"
        (click)="visible.set(!visible())"
      >
        <i class="pi" [class]="visible() ? 'pi-eye-slash' : 'pi-eye'" style="font-size: 0.7rem"></i>
      </button>
    </div>
    @if (showRules() && value()) {
      <ul class="mt-2 grid gap-1">
        @for (check of checks(); track check.label) {
          <li class="flex items-center gap-1.5 text-[0.7rem]" [class]="check.ok ? 'text-emerald-600' : 'text-slate-400'">
            <i class="pi" [class]="check.ok ? 'pi-check-circle' : 'pi-circle'" style="font-size: 0.6rem"></i>{{ check.label }}
          </li>
        }
      </ul>
    }
  `,
})
export class PasswordFieldComponent {
  readonly value = model('');
  readonly inputId = input.required<string>();
  readonly autocomplete = input<'current-password' | 'new-password'>('current-password');
  readonly placeholder = input('');
  readonly showRules = input(false);
  readonly email = input('');
  protected readonly visible = signal(false);
  protected readonly checks = computed(() => passwordChecks(this.value(), this.email()));
}

export const passwordOk = (password: string, email = '') => passwordChecks(password, email).every((c) => c.ok);
