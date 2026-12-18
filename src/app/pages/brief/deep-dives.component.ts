import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { VERDICTS, verdictLabel } from '../../content/labels';
import { DeepDive, Verdict } from '../../models/api.models';

/** Deep-dive delta analysis: them, us, and the verdict, one card per theme. */
@Component({
  selector: 'app-deep-dives',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <h2 class="mini-caps mb-3 flex items-center gap-2">Deep-dive delta analysis <span class="chip-neutral">{{ dives().length }}</span></h2>
    <div class="grid gap-3 lg:grid-cols-2">
      @for (d of dives(); track $index) {
        <article class="card px-4 py-4 text-xs leading-relaxed break-words text-slate-600 sm:px-5">
          <h3 class="mb-3 text-sm font-semibold text-slate-900">{{ d.title }}</h3>
          <h4 class="mini-caps mb-1 text-slate-700">{{ d.them_label }}</h4>
          <p class="mb-3">{{ d.them }}</p>
          <h4 class="mini-caps mb-1 text-slate-700">{{ d.us_label }}</h4>
          <p class="mb-3">{{ d.us }}</p>
          <h4 class="mini-caps mb-1 text-slate-700">Verdict</h4>
          <p><span class="mr-1.5 rounded px-1.5 py-0.5 text-[0.6rem] font-bold" [class]="chip(d.verdict)">{{ label(d.verdict) }}</span>{{ d.verdict_text }}</p>
        </article>
      }
    </div>
  `,
})
export class DeepDivesComponent {
  readonly dives = input.required<DeepDive[]>();
  readonly company = input.required<string>();

  protected label(v: Verdict): string {
    return verdictLabel(v, this.company());
  }

  protected chip(v: Verdict): string {
    return VERDICTS[v]?.chip ?? VERDICTS.watch.chip;
  }
}
