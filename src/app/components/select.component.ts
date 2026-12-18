import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, model, signal } from '@angular/core';

export interface SelectOption {
  value: string;
  label: string;
  hint?: string;
}

let nextId = 0;

/**
 * Custom single-select dropdown, in the style of a filterable list:
 * the trigger and panel join into one element and options show a radio dot.
 *
 * Keyboard (focus stays on the trigger, the highlighted option is announced through
 * aria-activedescendant): ↓/↑/Enter/Space open; ↓/↑/Home/End move; typing jumps to the next
 * option starting with those letters; Enter/Space choose; Escape/Tab close.
 */
@Component({
  selector: 'app-select',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'relative block',
    '(document:click)': 'onDocumentClick($event)',
  },
  template: `
    <button
      #trigger
      type="button"
      role="combobox"
      class="flex w-full cursor-pointer items-center justify-between gap-2 border px-3 py-2 text-left text-xs transition-all duration-150"
      [class]="triggerClass()"
      [attr.id]="inputId()"
      [attr.aria-expanded]="open()"
      [attr.aria-controls]="listId"
      [attr.aria-activedescendant]="open() && active() >= 0 ? listId + '-' + active() : null"
      aria-haspopup="listbox"
      [disabled]="disabled()"
      (click)="toggle()"
      (keydown)="onKey($event)"
    >
      <span class="min-w-0 flex-1 truncate" [class]="selected() ? (dark() ? 'font-semibold text-white' : 'font-medium text-slate-800') : 'text-slate-400'">
        {{ selected()?.label ?? placeholder() }}
      </span>
      <i class="pi pi-chevron-down shrink-0 text-slate-400 transition-transform duration-200" [class.rotate-180]="open()" style="font-size: 0.55rem"></i>
    </button>

    @if (open()) {
      <div
        class="absolute top-full left-0 z-30 max-h-64 w-full overflow-y-auto rounded-b-lg border border-t-0 bg-white [scrollbar-width:thin]"
        [class]="dark() ? 'border-brand-700' : 'border-blue-300'"
        role="listbox"
        [attr.id]="listId"
      >
        @for (opt of options(); track opt.value; let i = $index) {
          <button
            type="button"
            role="option"
            tabindex="-1"
            [attr.id]="listId + '-' + i"
            [attr.aria-selected]="opt.value === value()"
            class="flex w-full cursor-pointer items-center gap-2 border-b border-slate-50 px-3 py-2 text-left text-xs transition-colors select-none last:border-b-0"
            [class]="optionClass(opt, i)"
            (mouseenter)="active.set(i)"
            (click)="choose(opt.value)"
          >
            <span
              class="h-2 w-2 shrink-0 rounded-full border-[1.5px] transition-all"
              [class]="opt.value === value() ? 'border-blue-500 bg-blue-500' : 'border-slate-300'"
            ></span>
            <span class="min-w-0 flex-1 truncate">{{ opt.label }}</span>
            @if (opt.hint) {
              <span class="shrink-0 text-[0.65rem] font-normal text-slate-400">{{ opt.hint }}</span>
            }
          </button>
        } @empty {
          <p class="px-3 py-2 text-xs text-slate-400">No options</p>
        }
      </div>
    }
  `,
})
export class SelectComponent {
  readonly options = input.required<SelectOption[]>();
  readonly value = model<string | null>(null);
  readonly placeholder = input('Select…');
  readonly inputId = input<string | null>(null);
  readonly disabled = input(false);
  /** Dark variant for the brand sidebar. */
  readonly dark = input(false);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly listId = `app-select-${nextId++}`;
  protected readonly open = signal(false);
  /** Index of the highlighted option while open. */
  protected readonly active = signal(-1);
  private typed = '';
  private typedAt = 0;

  protected readonly selected = computed(() => this.options().find((o) => o.value === this.value()) ?? null);
  protected readonly triggerClass = computed(() => {
    const shape = this.open() ? 'rounded-t-lg' : 'rounded-lg';
    const focus = ' focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-400';
    if (this.dark()) return `${shape} border-brand-700 bg-brand-800 hover:border-brand-700 hover:bg-white/10` + focus;
    return (this.open() ? `${shape} border-blue-300 bg-white` : `${shape} border-slate-200 bg-slate-50 hover:border-slate-300 hover:bg-slate-100`) + focus;
  });

  protected optionClass(opt: SelectOption, index: number): string {
    if (opt.value === this.value()) return 'bg-blue-50 font-semibold text-blue-700';
    return index === this.active() ? 'bg-slate-100 text-slate-800' : 'text-slate-600';
  }

  protected toggle(): void {
    if (this.open()) this.close();
    else this.show();
  }

  private show(): void {
    this.open.set(true);
    this.active.set(Math.max(0, this.options().findIndex((o) => o.value === this.value())));
    this.scrollActive();
  }

  private close(): void {
    this.open.set(false);
    this.active.set(-1);
  }

  protected choose(value: string): void {
    this.value.set(value);
    this.close();
    // Back to the trigger, so keyboard users continue from where they were.
    this.host.nativeElement.querySelector<HTMLButtonElement>('button[role=combobox]')?.focus();
  }

  protected onKey(event: KeyboardEvent): void {
    const count = this.options().length;
    if (!this.open()) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
        event.preventDefault();
        this.show();
      }
      return;
    }
    const move = (to: number) => {
      event.preventDefault();
      this.active.set(Math.min(Math.max(to, 0), count - 1));
      this.scrollActive();
    };
    switch (event.key) {
      case 'ArrowDown':
        return move(this.active() + 1);
      case 'ArrowUp':
        return move(this.active() - 1);
      case 'Home':
        return move(0);
      case 'End':
        return move(count - 1);
      case 'Enter':
      case ' ': {
        event.preventDefault();
        const opt = this.options()[this.active()];
        if (opt) this.choose(opt.value);
        return;
      }
      case 'Escape':
        event.preventDefault();
        event.stopPropagation();
        return this.close();
      case 'Tab':
        return this.close();
      default:
        if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) this.typeAhead(event.key, move);
    }
  }

  /** Jumps to the next option whose label starts with what was typed in the last half second. */
  private typeAhead(key: string, move: (to: number) => void): void {
    const now = Date.now();
    this.typed = (now - this.typedAt < 500 ? this.typed : '') + key.toLowerCase();
    this.typedAt = now;
    const options = this.options();
    for (let step = this.typed.length === 1 ? 1 : 0; step <= options.length; step++) {
      const i = (this.active() + step) % options.length;
      if (options[i]?.label.toLowerCase().startsWith(this.typed)) return move(i);
    }
  }

  private scrollActive(): void {
    queueMicrotask(() => document.getElementById(`${this.listId}-${this.active()}`)?.scrollIntoView({ block: 'nearest' }));
  }

  protected onDocumentClick(event: MouseEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.close();
  }
}
