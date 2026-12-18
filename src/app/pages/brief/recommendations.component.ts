import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { PRIORITY_LABEL, TEAMS } from '../../content/labels';
import { TeamRecs } from '../../models/api.models';

/** Strategic recommendations, one card per team. */
@Component({
  selector: 'app-recommendations',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <h2 class="mini-caps mb-3 flex items-center gap-2">Strategic recommendations <span class="chip-neutral">{{ recs().length }}</span></h2>
    <div class="grid gap-3">
      @for (t of recs(); track t.team) {
        <article class="card px-4 py-4 sm:px-5">
          <h3 class="mb-2 text-[0.65rem] font-bold tracking-wider text-blue-700 uppercase">{{ teams[t.team] }}</h3>
          <ul class="list-disc space-y-1.5 pl-4 text-xs leading-relaxed break-words text-slate-600">
            @for (i of t.items; track $index) {
              <li>
                <strong class="font-semibold" [class]="priorities[i.priority].chip">{{ priorities[i.priority].label }}</strong>
                @if (i.lead) {
                  <strong class="font-semibold text-slate-900"> — {{ i.lead }}</strong>
                }
                <strong class="text-slate-900">:</strong>
                {{ i.text }}
              </li>
            }
          </ul>
        </article>
      }
    </div>
  `,
})
export class RecommendationsComponent {
  readonly recs = input.required<TeamRecs[]>();

  protected readonly teams = TEAMS;
  protected readonly priorities = PRIORITY_LABEL;
}
