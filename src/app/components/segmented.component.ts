import { ChangeDetectionStrategy, Component, ElementRef, afterRender, input, model, signal, viewChildren } from '@angular/core';

export interface SegmentOption<T extends string = string> {
  value: T;
  label: string;
  icon?: string;
  /** Shown after the label, e.g. how many items the option holds. */
  count?: number | string | null;
  title?: string;
}

/** Where each control's indicator last was, by `memoryKey`, so a control re-created on the next
 *  page (the Settings tabs) slides from the old option instead of appearing on the new one. */
const lastPosition = new Map<string, { x: number; width: number }>();

/**
 * Segmented control: a flat track with a white indicator that slides under the selected option.
 * The indicator is measured from the selected button, so options can have any width. Respects
 * the system "reduce motion" setting. Flat by design: a border, never a shadow.
 */
@Component({
  selector: 'app-segmented',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': "stretch() ? 'inline-flex max-w-full w-full sm:w-auto' : 'inline-flex max-w-full'", '(window:resize)': 'measure()' },
  template: `
    <div class="relative flex max-w-full overflow-x-auto rounded-lg bg-slate-100 p-0.5 [scrollbar-width:none]" [class.w-full]="stretch()" role="radiogroup" [attr.aria-label]="ariaLabel()">
      @if (indicator(); as pos) {
        <span
          aria-hidden="true"
          class="pointer-events-none absolute top-0.5 bottom-0.5 left-0 rounded-md border border-slate-200 bg-white ease-out motion-reduce:transition-none"
          [class]="animate() ? 'transition-[transform,width] duration-200' : ''"
          [style.width.px]="pos.width"
          [style.transform]="'translateX(' + pos.x + 'px)'"
        ></span>
      }
      @for (opt of options(); track opt.value) {
        <button
          #option
          type="button"
          role="radio"
          [attr.aria-checked]="opt.value === value()"
          [attr.data-value]="opt.value"
          [title]="opt.title ?? ''"
          class="relative z-10 flex shrink-0 items-center gap-1.5 rounded-md font-medium whitespace-nowrap transition-colors duration-200"
          [class]="(size() === 'sm' ? 'px-2.5 py-1.5 text-xs sm:py-1 ' : 'px-3 py-2 text-xs sm:py-1.5 ') + (stretch() ? 'flex-1 justify-center sm:flex-none ' : '') + (opt.value === value() ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800')"
          (click)="select(opt.value)"
        >
          @if (opt.icon) {
            <i class="pi" [class]="opt.icon" style="font-size: 0.65rem"></i>
          }
          {{ opt.label }}
          @if (opt.count !== undefined && opt.count !== null) {
            <span class="tabular-nums" [class]="opt.value === value() ? 'text-slate-500' : 'text-slate-400'">{{ opt.count }}</span>
          }
        </button>
      }
    </div>
  `,
})
export class SegmentedComponent<T extends string = string> {
  readonly options = input.required<SegmentOption<T>[]>();
  readonly value = model.required<T>();
  readonly ariaLabel = input<string | null>(null);
  readonly size = input<'sm' | 'md'>('sm');
  /** Phones: fill the width, equal segments (from sm up it sizes to its options). */
  readonly stretch = input(false);
  /** Set to keep the indicator's position across pages (see `lastPosition`). */
  readonly memoryKey = input<string | null>(null);

  private readonly buttons = viewChildren<ElementRef<HTMLButtonElement>>('option');
  protected readonly indicator = signal<{ x: number; width: number } | null>(null);
  /** Off for the first placement, so the indicator doesn't slide in from the left on load. */
  protected readonly animate = signal(false);

  constructor() {
    // Measure after every render: the selection, the labels (counts) or the fonts may have changed.
    afterRender(() => this.measure());
  }

  protected select(value: T): void {
    this.animate.set(true);
    this.value.set(value);
  }

  protected measure(): void {
    const active = this.buttons().find((b) => b.nativeElement.dataset['value'] === this.value())?.nativeElement;
    if (!active) {
      if (this.indicator()) this.indicator.set(null);
      return;
    }
    const pos = { x: active.offsetLeft, width: active.offsetWidth };
    const now = this.indicator();
    if (now && now.x === pos.x && now.width === pos.width) return;

    const key = this.memoryKey();
    if (!now && key && lastPosition.has(key)) {
      // Start where the control was on the previous page, then slide to the new option.
      this.indicator.set(lastPosition.get(key)!);
      requestAnimationFrame(() => {
        this.animate.set(true);
        this.indicator.set(pos);
      });
    } else {
      this.indicator.set(pos);
    }
    if (key) lastPosition.set(key, pos);
    // Selection changes made from outside (e.g. a remembered filter) slide too after the first placement.
    if (now) this.animate.set(true);
  }
}
