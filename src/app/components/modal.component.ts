import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, input, model } from '@angular/core';

export type ModalTone = 'blue' | 'red' | 'amber';

const TONES: Record<ModalTone, string> = {
  blue: 'bg-blue-50 text-blue-600',
  red: 'bg-red-50 text-red-500',
  amber: 'bg-amber-50 text-amber-600',
};
const SIZES = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-xl', xl: 'max-w-3xl' } as const;

/**
 * Reusable dialog: backdrop, header (icon, title, subtitle, close), and your content.
 * Lay the content out with the `modal-body` and `modal-footer` utilities, usually inside a <form>:
 *
 *   <app-modal [(open)]="showIt" title="New category" icon="pi-folder-plus">
 *     <form (ngSubmit)="save()">
 *       <div class="modal-body">…fields…</div>
 *       <div class="modal-footer"><button class="btn-secondary" type="button" (click)="showIt.set(false)">Cancel</button>…</div>
 *     </form>
 *   </app-modal>
 *
 * Closes on Escape, the backdrop and the × button; focuses the first field when it opens.
 */
@Component({
  selector: 'app-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'open() && close()' },
  template: `
    @if (open()) {
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4">
        <!-- The backdrop closes on click; keyboard users have Escape and the × button, so it stays out of the tab order. -->
        <button type="button" tabindex="-1" aria-label="Close" class="animate-fade-in absolute inset-0 cursor-default bg-slate-900/40" (click)="close()"></button>
        <div
          class="animate-modal-in relative flex max-h-[calc(100dvh-2rem)] w-full flex-col rounded-xl border border-slate-200 bg-white"
          [class]="sizes[size()]"
          [attr.role]="tone() === 'red' ? 'alertdialog' : 'dialog'"
          aria-modal="true"
          [attr.aria-label]="title()"
        >
          <div class="flex shrink-0 items-start gap-3 px-5 pt-5 pb-3">
            @if (icon()) {
              <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full" [class]="tones[tone()]">
                <i class="pi" [class]="icon()" style="font-size: 0.8rem"></i>
              </span>
            }
            <div class="min-w-0 flex-1 pt-0.5">
              <p class="text-sm font-semibold text-slate-800">{{ title() }}</p>
              @if (subtitle()) {
                <p class="mt-0.5 text-xs leading-relaxed text-slate-500">{{ subtitle() }}</p>
              }
            </div>
            <button type="button" class="btn-icon -mt-1 -mr-2 shrink-0" aria-label="Close" (click)="close()">
              <i class="pi pi-times" style="font-size: 0.65rem"></i>
            </button>
          </div>
          <!-- Tall content scrolls inside the dialog, which never grows past the screen. -->
          <div class="min-h-0 overflow-y-auto"><ng-content /></div>
        </div>
      </div>
    }
  `,
})
export class ModalComponent {
  readonly open = model(false);
  readonly title = input.required<string>();
  readonly subtitle = input<string | null>(null);
  /** A PrimeIcons class, e.g. 'pi-folder-plus'. */
  readonly icon = input<string | null>(null);
  readonly tone = input<ModalTone>('blue');
  readonly size = input<keyof typeof SIZES>('md');

  protected readonly tones = TONES;
  protected readonly sizes = SIZES;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    effect(() => {
      if (!this.open()) return;
      // After the panel renders, focus the first field (or the first button, e.g. in a confirm dialog).
      setTimeout(() => {
        const root = this.host.nativeElement;
        const target = root.querySelector<HTMLElement>('[autofocus], input, textarea') ?? root.querySelector<HTMLElement>('.modal-footer button:last-child');
        target?.focus();
      });
    });
  }

  close(): void {
    this.open.set(false);
  }
}
