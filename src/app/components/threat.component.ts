import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { THREAT_LABELS } from '../content/labels';
import { threatClass } from '../ui/status';

/** Threat score 1–5 as a small square. */
@Component({
  selector: 'app-threat',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex' },
  template: `
    <span
      class="inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1 text-[0.7rem] font-bold tabular-nums"
      [class]="cls()"
      [title]="value() ? 'Threat ' + value() + '/5: ' + labels[value()!] : 'No threat score yet'"
    >
      {{ value() ?? '–' }}
    </span>
  `,
})
export class ThreatComponent {
  readonly value = input<number | null | undefined>(null);
  protected readonly labels = THREAT_LABELS;
  protected readonly cls = computed(() => threatClass(this.value()));
}
