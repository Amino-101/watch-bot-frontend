import { ChangeDetectionStrategy, Component, OnInit, input, signal } from '@angular/core';

function readHidden(key: string): boolean {
  try {
    return localStorage.getItem(`watchbot.help.${key}`) === 'hidden';
  } catch {
    return false;
  }
}

/** Dismissible "what is this page for" panel. Remembers per page if the user hid it. */
@Component({
  selector: 'app-help-banner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    @if (hidden()) {
      <button class="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:underline" (click)="setHidden(false)">
        <i class="pi pi-info-circle" style="font-size: 0.7rem"></i> {{ title() }}
      </button>
    } @else {
      <div class="card mb-5 flex gap-3 px-4 py-3">
        <i class="pi pi-info-circle mt-0.5 shrink-0 text-slate-400" style="font-size: 0.85rem"></i>
        <div class="min-w-0 flex-1 text-xs leading-relaxed text-slate-600">
          <p class="mb-1 font-semibold text-slate-800">{{ title() }}</p>
          <ng-content />
        </div>
        <button class="btn-icon -mt-1 -mr-2 shrink-0" title="Hide" aria-label="Hide help" (click)="setHidden(true)">
          <i class="pi pi-times" style="font-size: 0.6rem"></i>
        </button>
      </div>
    }
  `,
})
export class HelpBannerComponent implements OnInit {
  readonly key = input.required<string>();
  readonly title = input.required<string>();

  protected readonly hidden = signal(false);

  ngOnInit(): void {
    this.hidden.set(readHidden(this.key()));
  }

  protected setHidden(hidden: boolean): void {
    this.hidden.set(hidden);
    try {
      localStorage.setItem(`watchbot.help.${this.key()}`, hidden ? 'hidden' : 'shown');
    } catch {
      /* storage unavailable: preference just won't persist */
    }
  }
}
