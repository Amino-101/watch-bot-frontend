import { ChangeDetectionStrategy, Component, ElementRef, inject, input, signal } from '@angular/core';

/**
 * A button that opens a small menu (Share ▾, ⋯). Put the entries inside as buttons or links with
 * the `menu-item` class; any click inside closes the menu, as do Escape and a click elsewhere.
 *
 *   <app-menu label="Share" icon="pi-share-alt">
 *     <button class="menu-item" (click)="copy()"><i class="pi pi-copy"></i> Copy Markdown</button>
 *   </app-menu>
 *
 * Without a label the trigger is an icon button (use `ariaLabel`).
 */
@Component({
  selector: 'app-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'relative inline-flex',
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'open.set(false)',
  },
  template: `
    <button
      type="button"
      [class]="label() ? (primary() ? 'btn-primary' : 'btn-secondary') : 'btn-icon border border-slate-200 bg-white'"
      [attr.aria-label]="ariaLabel() ?? label()"
      aria-haspopup="menu"
      [attr.aria-expanded]="open()"
      [disabled]="disabled()"
      (click)="open.set(!open())"
    >
      <i class="pi" [class]="icon()" style="font-size: 0.7rem"></i>
      @if (label()) {
        {{ label() }} <i class="pi pi-chevron-down text-slate-400" style="font-size: 0.55rem"></i>
      }
    </button>
    @if (open()) {
      <div
        role="menu"
        class="animate-fade-in absolute top-full z-40 mt-1 flex min-w-52 flex-col rounded-lg border border-slate-200 bg-white p-1"
        [class]="align() === 'right' ? 'right-0' : 'left-0'"
      >
        <ng-content />
      </div>
    }
  `,
})
export class MenuComponent {
  readonly label = input<string | null>(null);
  readonly icon = input('pi-ellipsis-h');
  readonly ariaLabel = input<string | null>(null);
  readonly primary = input(false);
  readonly disabled = input(false);
  readonly align = input<'left' | 'right'>('right');

  protected readonly open = signal(false);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Close on a click elsewhere, or on an entry (a button or link inside the menu). */
  protected onDocumentClick(event: MouseEvent): void {
    if (!this.open()) return;
    const target = event.target as Element | null;
    if (!target || !this.host.nativeElement.contains(target) || target.closest('[role=menu] a, [role=menu] button')) this.open.set(false);
  }
}
