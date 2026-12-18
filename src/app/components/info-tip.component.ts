import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';

/** Small "?" that explains a term on hover, keyboard focus or a tap. */
@Component({
  selector: 'app-info-tip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative inline-flex align-middle normal-case tracking-normal' },
  template: `
    <button
      type="button"
      class="peer -m-2 inline-flex cursor-help p-2 text-slate-300 transition-colors duration-150 hover:text-blue-500 focus:text-blue-500 focus:outline-none"
      [attr.aria-label]="text()"
      [attr.aria-expanded]="open()"
      (click)="open.set(!open())"
      (blur)="open.set(false)"
    >
      <i class="pi pi-question-circle" style="font-size: 0.7rem"></i>
    </button>
    <span
      class="pointer-events-none absolute top-full z-30 mt-1.5 w-64 max-w-[calc(100vw-2rem)] rounded-lg bg-slate-800 px-3 py-2 text-left text-[0.7rem] leading-relaxed font-normal whitespace-normal text-white transition-opacity duration-150 peer-hover:opacity-100 peer-focus-visible:opacity-100"
      [class]="(align() === 'right' ? 'right-0' : 'left-1/2 -translate-x-1/2') + (open() ? ' opacity-100' : ' opacity-0')"
      role="tooltip"
    >
      {{ text() }}
    </span>
  `,
})
export class InfoTipComponent {
  /** Shown by a tap (touch screens) as well as by hover or keyboard focus. */
  protected readonly open = signal(false);
  readonly text = input.required<string>();
  readonly align = input<'center' | 'right'>('center');
}
