import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** On/off toggle with its label on the left. The parent owns the state and flips it on (toggled). */
@Component({
  selector: 'app-switch',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      role="switch"
      class="flex cursor-pointer items-center gap-2 text-[0.65rem] font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60"
      [class]="checked() ? 'text-blue-700' : 'text-slate-400'"
      [attr.aria-checked]="checked()"
      [attr.aria-label]="ariaLabel() || label()"
      [attr.title]="hint()"
      [disabled]="disabled()"
      (click)="toggled.emit()"
    >
      {{ label() }}
      <span class="relative inline-block h-4 w-8 shrink-0 rounded-full transition-colors duration-200" [class]="checked() ? 'bg-blue-600' : 'bg-slate-300'">
        <span class="absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all duration-200" [class]="checked() ? 'left-4.5' : 'left-0.5'"></span>
      </span>
    </button>
  `,
})
export class SwitchComponent {
  readonly checked = input(false);
  readonly label = input('');
  readonly ariaLabel = input('');
  readonly hint = input<string | null>(null);
  readonly disabled = input(false);
  readonly toggled = output<void>();
}
