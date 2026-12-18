import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { ThreatComponent } from '../../components/threat.component';
import { CompetitorRow } from '../../models/api.models';

/** Competitors at a glance: news count, top threat, gaps and wins. A row filters the news to that competitor. */
@Component({
  selector: 'app-competitor-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ThreatComponent],
  host: { class: 'card block overflow-hidden' },
  template: `
    <h2 class="mini-caps px-4 pt-4 pb-1 sm:px-5">Competitors at a glance</h2>
    <div class="overflow-x-auto">
      <table class="w-full min-w-[22rem]">
        <thead>
          <tr>
            <th class="ui-th">Competitor</th>
            <th class="ui-th text-right">News</th>
            <th class="ui-th text-right">Top threat</th>
            <th class="ui-th text-right">Gaps</th>
            <th class="ui-th text-right">Wins</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.competitor) {
            <tr class="hover:bg-slate-50">
              <td class="ui-td py-1.5 font-medium">
                <button type="button" class="text-left hover:text-blue-700 hover:underline" [title]="'Show only ' + row.competitor + ' in the news'" (click)="pick.emit(row.competitor)">
                  {{ row.competitor }}
                </button>
              </td>
              <td class="ui-td py-1.5 text-right tabular-nums">{{ row.cards }}</td>
              <td class="ui-td py-1.5 text-right"><app-threat [value]="row.top_threat" /></td>
              <td class="ui-td py-1.5 text-right tabular-nums" [class.text-red-600]="row.gaps">{{ row.gaps || '–' }}</td>
              <td class="ui-td py-1.5 text-right tabular-nums" [class.text-green-700]="row.wins">{{ row.wins || '–' }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class CompetitorTableComponent {
  readonly rows = input.required<CompetitorRow[]>();
  readonly pick = output<string>();
}
