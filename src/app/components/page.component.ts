import { ChangeDetectionStrategy, Component, ElementRef, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * The layout of every signed-in page: a fixed header (icon, title, subtitle, actions, an optional
 * toolbar row) and under it the page body, which is the only thing that scrolls. The scrollbar
 * therefore starts below the header, never beside it.
 *
 *   <app-page title="Competitors" subtitle="..." icon="pi-users">
 *     <button actions class="btn-primary">Add</button>
 *     <div toolbar>tabs or filters</div>
 *     ...body...
 *   </app-page>
 *
 * `wide` drops the max width (dashboards); `flush` drops the body padding (nested layouts that
 * bring their own, like a settings page inside a settings shell).
 */
@Component({
  selector: 'app-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  template: `
    <header class="shrink-0 border-b bg-slate-50 transition-colors duration-200" [class]="scrolled() ? 'border-slate-200' : 'border-transparent'">
      <div class="mx-auto px-4 pt-4 pb-3 sm:px-8 sm:pt-6" [class.max-w-6xl]="!wide()">
        @if (back()) {
          <a [routerLink]="back()" class="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline">
            <i class="pi pi-arrow-left" style="font-size: 0.6rem"></i> {{ backLabel() }}
          </a>
        }
        <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <!-- basis-64: on narrow screens the actions wrap under the title instead of squeezing it. -->
          <div class="flex min-w-0 flex-1 basis-64 items-center gap-3">
            @if (icon()) {
              <div class="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 sm:flex">
                <i class="pi" [class]="icon()" style="font-size: 0.9rem"></i>
              </div>
            }
            <div class="min-w-0">
              <h1 class="truncate text-base leading-tight font-semibold text-slate-900 sm:text-lg">{{ title() }}</h1>
              <div class="mt-0.5 text-xs text-slate-500 empty:hidden">{{ subtitle() }}<ng-content select="[subtitle]" /></div>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-2 empty:hidden"><ng-content select="[actions]" /></div>
        </div>
        <div class="mt-3 empty:hidden"><ng-content select="[toolbar]" /></div>
      </div>
    </header>
    <div #body class="page-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain" (scroll)="onScroll()">
      <div class="mx-auto" [class]="(wide() ? '' : 'max-w-6xl ') + (flush() ? '' : 'px-4 pt-4 pb-12 sm:px-8')">
        <ng-content />
      </div>
    </div>
  `,
})
export class PageComponent {
  readonly title = input.required<string>();
  readonly subtitle = input('');
  readonly icon = input<string | null>(null);
  /** Optional link above the title, e.g. back to a list. */
  readonly back = input<string | null>(null);
  readonly backLabel = input('Back');
  readonly wide = input(false);
  readonly flush = input(false);

  protected readonly scrolled = signal(false);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected onScroll(): void {
    const body = this.host.nativeElement.querySelector('.page-scroll');
    const scrolled = (body?.scrollTop ?? 0) > 4;
    if (scrolled !== this.scrolled()) this.scrolled.set(scrolled);
  }
}
