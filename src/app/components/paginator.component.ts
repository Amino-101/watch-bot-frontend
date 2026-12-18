import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';

import { SelectComponent } from './select.component';

/** "1–10 of 42 · ‹ 1 2 3 › · 10 per page". `page` is 1-based; both page and size are two-way bindable. */
@Component({
  selector: 'app-paginator',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SelectComponent],
  host: { class: 'flex flex-wrap items-center justify-between gap-3 px-5 py-3' },
  template: `
    <span class="text-[0.7rem] text-slate-500 tabular-nums">
      @if (total()) {
        {{ from() }}–{{ to() }} of {{ total() }}
      } @else {
        0 items
      }
    </span>
    <div class="flex items-center gap-3">
      @if (pages() > 1) {
        <div class="flex items-center gap-0.5">
          <button type="button" class="btn-icon" aria-label="Previous page" [disabled]="current() <= 1" (click)="go(current() - 1)">
            <i class="pi pi-chevron-left" style="font-size: 0.6rem"></i>
          </button>
          @for (p of pageList(); track $index) {
            @if (p === null) {
              <span class="px-1 text-xs text-slate-400">…</span>
            } @else {
              <button
                type="button"
                class="h-7 min-w-7 rounded-lg px-1.5 text-xs tabular-nums transition-colors duration-150"
                [class]="p === current() ? 'bg-blue-50 font-semibold text-blue-700' : 'text-slate-500 hover:bg-slate-100'"
                [attr.aria-current]="p === current() ? 'page' : null"
                (click)="go(p)"
              >
                {{ p }}
              </button>
            }
          }
          <button type="button" class="btn-icon" aria-label="Next page" [disabled]="current() >= pages()" (click)="go(current() + 1)">
            <i class="pi pi-chevron-right" style="font-size: 0.6rem"></i>
          </button>
        </div>
      }
      <app-select class="w-28" [options]="sizeOptions" [value]="'' + pageSize()" (valueChange)="setSize($event)" />
    </div>
  `,
})
export class PaginatorComponent {
  readonly total = input.required<number>();
  readonly page = model(1);
  readonly pageSize = model(10);

  protected readonly sizeOptions = [10, 25, 50, 100].map((n) => ({ value: String(n), label: `${n} per page` }));

  protected readonly pages = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize())));
  /** Clamped so a stale stored page (e.g. after deleting items) never shows an empty list. */
  protected readonly current = computed(() => Math.min(Math.max(1, this.page()), this.pages()));
  protected readonly from = computed(() => (this.current() - 1) * this.pageSize() + 1);
  protected readonly to = computed(() => Math.min(this.total(), this.current() * this.pageSize()));

  /** First, last, and two around the current page, with gaps as null. */
  protected readonly pageList = computed<(number | null)[]>(() => {
    const n = this.pages();
    const c = this.current();
    const wanted = [...new Set([1, n, c - 1, c, c + 1].filter((p) => p >= 1 && p <= n))].sort((a, b) => a - b);
    const out: (number | null)[] = [];
    wanted.forEach((p, i) => {
      if (i && p - wanted[i - 1] > 1) out.push(null);
      out.push(p);
    });
    return out;
  });

  protected go(p: number): void {
    this.page.set(Math.min(Math.max(1, p), this.pages()));
  }

  protected setSize(value: string | null): void {
    this.pageSize.set(Number(value) || 10);
    this.page.set(1);
  }
}

/** Slice helper so every list pages the same way, with the same clamping as the paginator. */
export function pageOf<T>(items: T[], page: number, size: number): T[] {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const p = Math.min(Math.max(1, page), pages);
  return items.slice((p - 1) * size, p * size);
}
