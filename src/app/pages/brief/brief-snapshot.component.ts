import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

import { LEVELS, LEVEL_ORDER } from '../../content/labels';
import { Brief, Level } from '../../models/api.models';
import { CardFilter } from './brief.utils';

/** The market snapshot with its key figures, and the four threat tiles (which also filter the news). */
@Component({
  selector: 'app-brief-snapshot',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    @let b = brief();
    <section class="card mb-5 px-4 py-5 sm:px-6" aria-label="Market snapshot">
      <p class="text-sm leading-relaxed text-slate-600"><strong class="text-slate-900">Market snapshot.</strong> {{ b.snapshot }}</p>
      @if (b.key_figures.length) {
        <div class="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-slate-100 pt-4 sm:flex sm:flex-wrap sm:gap-x-10">
          @for (f of b.key_figures; track $index) {
            <div class="min-w-0">
              <p class="text-lg font-bold text-slate-900 tabular-nums">{{ f.value }}</p>
              <p class="text-[0.65rem] tracking-wide text-slate-400 uppercase">{{ f.label }}</p>
            </div>
          }
        </div>
      }
    </section>

    <div class="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4" role="group" aria-label="Filter the news by threat level">
      @for (lv of levelOrder; track lv) {
        <button
          type="button"
          class="card cursor-pointer px-4 py-3.5 text-left transition-colors hover:border-slate-300 focus-visible:outline-2 focus-visible:outline-blue-400"
          [class.border-blue-400]="filter().level === lv"
          [attr.aria-pressed]="filter().level === lv"
          (click)="pick(lv)"
        >
          <p class="text-2xl leading-tight font-bold tabular-nums" [class]="levels[lv].text">{{ b.counts[lv] }}</p>
          <p class="mt-0.5 text-[0.65rem] font-semibold tracking-wider text-slate-500 uppercase">{{ levels[lv].label }} ({{ levels[lv].range }})</p>
        </button>
      }
    </div>
  `,
})
export class BriefSnapshotComponent {
  readonly brief = input.required<Brief>();
  readonly filter = model.required<CardFilter>();

  protected readonly levels = LEVELS;
  protected readonly levelOrder = LEVEL_ORDER;

  protected pick(lv: Level): void {
    this.filter.update((f) => ({ ...f, level: f.level === lv ? 'all' : lv }));
  }
}
