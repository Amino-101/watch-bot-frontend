import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { PageComponent } from '../components/page.component';
import { CATEGORIES, CATEGORY_ORDER, LEVELS, LEVEL_ORDER, SOURCE_KINDS, VERDICTS } from '../content/labels';
import { Verdict } from '../models/api.models';

@Component({
  selector: 'app-guide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PageComponent],
  template: `
    <app-page title="How it works" subtitle="Set up once; WatchBot keeps the brief up to date." icon="pi-question-circle">

    <!-- Steps -->
    <section class="card mb-5 px-5 py-5">
      <ol class="grid gap-3 md:grid-cols-4">
        @for (step of steps; track step.title; let i = $index) {
          <li class="rounded-lg bg-slate-50 px-3 py-3">
            <p class="flex items-center gap-2 text-xs font-semibold text-slate-800">
              <span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-600 text-[0.6rem] font-bold text-white">{{ i + 1 }}</span>
              {{ step.title }}
            </p>
            <p class="mt-1.5 text-[0.7rem] leading-relaxed text-slate-500">{{ step.text }}</p>
            <a [routerLink]="step.link" class="mt-2 inline-block text-[0.7rem] font-semibold text-blue-600 hover:underline">{{ step.cta }}</a>
          </li>
        }
      </ol>
    </section>

    <div class="grid gap-5 lg:grid-cols-2">
      <!-- The brief -->
      <section class="card px-5 py-4">
        <p class="card-title mb-3"><i class="pi pi-file text-slate-400" style="font-size: 0.8rem"></i> What a brief contains</p>
        <ul class="grid gap-2 text-xs leading-relaxed text-slate-600">
          <li><strong class="text-slate-800">Market snapshot:</strong> the moves that matter, in one paragraph, with a few key figures. Every figure points to a news item; numbers without a source are dropped.</li>
          <li>
            <strong class="text-slate-800">Threat counts:</strong>
            @for (l of levelOrder; track l) {
              <span class="font-semibold" [class]="levels[l].text">{{ levels[l].label }} ({{ levels[l].range }})</span>{{ $last ? '.' : ', ' }}
            }
            Counted from the news items, not written by the AI.
          </li>
          <li>
            <strong class="text-slate-800">News matrix:</strong> one card per competitor move, tagged
            @for (c of categoryOrder; track c) {
              <span class="rounded px-1 text-[0.65rem] font-semibold" [class]="categories[c].chip">{{ categories[c].label }}</span>{{ $last ? '' : ' ' }}
            }. Open a card for what happened, your equivalent and the verdicts:
            @for (v of verdictOrder; track v) {
              <span class="rounded px-1 text-[0.65rem] font-semibold" [class]="verdicts[v].chip">{{ v === 'win' ? 'WINS' : v.toUpperCase() }}</span>
              <span class="text-slate-500">{{ verdicts[v].hint }}</span>
            }
          </li>
          <li><strong class="text-slate-800">Deep dives:</strong> the 3–6 themes where the picture versus you matters most, with a verdict and what to do.</li>
          <li><strong class="text-slate-800">Recommendations:</strong> by team (product, sales, marketing, leadership), each HIGH, MED or LOW.</li>
          <li><strong class="text-slate-800">Watch next:</strong> releases, events and reports due in the next period.</li>
        </ul>
        <p class="mt-3 text-[0.7rem] text-slate-500">Download any brief as a standalone HTML page to share, or copy it as Markdown.</p>
      </section>

      <!-- Periods and filters -->
      <section class="card px-5 py-4">
        <p class="card-title mb-3"><i class="pi pi-sliders-h text-slate-400" style="font-size: 0.8rem"></i> Periods, filters and updates</p>
        <ul class="grid gap-2 text-xs leading-relaxed text-slate-600">
          <li><strong class="text-slate-800">Period:</strong> a week, month, quarter or year (the current one is "so far"), or custom dates from the ⋯ menu.</li>
          <li><strong class="text-slate-800">Filters:</strong> applied while reading: level, category, competitor. Routine items (threat 1) are hidden until you ask for them.</li>
          <li><strong class="text-slate-800">Standing items:</strong> important news (threat 4–5) from the year before the period, carried into the brief and marked "standing".</li>
          <li><strong class="text-slate-800">What changed:</strong> each brief is compared with the previous one of the same length: new, escalated and dropped news.</li>
          <li><strong class="text-slate-800">Automatic updates:</strong> weekly (last week's brief every Monday) or monthly (on the 1st), in Settings → Organization.</li>
        </ul>
      </section>

      <!-- Web search -->
      <section class="card px-5 py-4">
        <p class="card-title mb-3"><i class="pi pi-search text-slate-400" style="font-size: 0.8rem"></i> Web search</p>
        <p class="text-xs leading-relaxed text-slate-600">
          Feeds only list what a competitor publishes itself. When the AI connection can search, the AI also searches the web for each competitor and for your market
          (analyst rankings, press, acquisitions, events) within the period. Only results with a real link are kept. It needs a provider that can search:
          Claude, OpenAI, or a paid Gemini key.
          <a routerLink="/settings/ai" class="font-semibold text-blue-600 hover:underline">AI connection</a>
        </p>
      </section>

      <!-- Sources -->
      <section class="card px-5 py-4">
        <p class="card-title mb-3"><i class="pi pi-link text-slate-400" style="font-size: 0.8rem"></i> Sources, and when one fails</p>
        <ul class="mb-3 grid gap-1.5 text-xs text-slate-600">
          @for (k of sourceKinds; track k[0]) {
            <li><strong class="text-slate-800">{{ k[1].label }}:</strong> {{ k[1].hint }}</li>
          }
        </ul>
        <p class="text-xs leading-relaxed text-slate-600">
          A failing source shows red on its competitor page and in the run's log; it is never skipped silently. Sites change: open the competitor, press
          <strong>Test</strong> on the source, and switch it to the site's feed or sitemap with a pattern such as <span class="code-token">/blog/</span>.
        </p>
      </section>
    </div>
    </app-page>
  `,
})
export class GuideComponent {
  protected readonly levels = LEVELS;
  protected readonly levelOrder = LEVEL_ORDER;
  protected readonly categories = CATEGORIES;
  protected readonly categoryOrder = CATEGORY_ORDER;
  protected readonly verdicts = VERDICTS;
  protected readonly verdictOrder: Verdict[] = ['gap', 'parity', 'win', 'watch'];
  protected readonly sourceKinds = Object.entries(SOURCE_KINDS);
  protected readonly steps = [
    { title: 'Describe your company', text: 'What you sell and what makes you different. "Fill with AI" writes it from a prompt you paste into any assistant.', link: '/settings/organization', cta: 'Company profile' },
    { title: 'Add competitors', text: '"Add with AI" gives you a prompt; paste the answer back and WatchBot tests every source before saving.', link: '/competitors', cta: 'Competitors' },
    { title: 'Connect the AI', text: 'Paste an API key, Test connection, then Check the analyst.', link: '/settings/ai', cta: 'AI connection' },
    { title: 'Get the brief', text: 'Press Update now, or turn on weekly or monthly automatic updates. Each brief marks what changed since the last one.', link: '/brief', cta: 'Brief' },
  ];
}
