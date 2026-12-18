import { ChangeDetectionStrategy, Component, input, model, signal } from '@angular/core';

/** List of short names typed as tags: Enter or a comma adds one, Backspace on empty removes the last. */
@Component({
  selector: 'app-chip-input',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 focus-within:border-blue-400 focus-within:bg-white">
      @for (item of values(); track item) {
        <!-- Long entries (whole sentences) wrap instead of widening the page. -->
        <span class="chip-blue max-w-full whitespace-normal break-words">
          <span class="min-w-0">{{ item }}</span>
          <button type="button" class="-my-1.5 -mr-1.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-blue-400 hover:bg-blue-100 hover:text-blue-700" [attr.aria-label]="'Remove ' + item" (click)="remove(item)">
            <i class="pi pi-times" style="font-size: 0.5rem"></i>
          </button>
        </span>
      }
      <input
        class="min-w-32 flex-1 bg-transparent px-1 py-0.5 text-xs outline-none placeholder:text-slate-400"
        [attr.id]="inputId()"
        [placeholder]="values().length ? 'Add another…' : placeholder()"
        [value]="draft()"
        (input)="onInput($event)"
        (keydown.enter)="$event.preventDefault(); commit()"
        (keydown.backspace)="onBackspace()"
        (blur)="commit()"
      />
    </div>
  `,
})
export class ChipInputComponent {
  readonly values = model<string[]>([]);
  readonly placeholder = input('Type a name and press Enter');
  readonly inputId = input<string | null>(null);

  protected readonly draft = signal('');

  protected onInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    if (!value.includes(',')) {
      this.draft.set(value);
      return;
    }
    const parts = value.split(',');
    parts.slice(0, -1).forEach((p) => this.push(p));
    this.draft.set(parts[parts.length - 1]);
  }

  /** Adds whatever is typed; also call before saving so a half-typed name isn't lost. */
  commit(): void {
    this.push(this.draft());
    this.draft.set('');
  }

  protected onBackspace(): void {
    if (!this.draft()) this.values.update((list) => list.slice(0, -1));
  }

  protected remove(item: string): void {
    this.values.update((list) => list.filter((v) => v !== item));
  }

  private push(raw: string): void {
    const name = raw.trim();
    if (!name || this.values().some((v) => v.toLowerCase() === name.toLowerCase())) return;
    this.values.update((list) => [...list, name]);
  }
}
