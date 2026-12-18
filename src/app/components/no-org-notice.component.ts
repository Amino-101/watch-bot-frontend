import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Welcome card shown on every organization page until the first organization exists. */
@Component({
  selector: 'app-no-org-notice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <div class="card mx-auto max-w-2xl px-8 py-9 text-center">
      <div class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-blue-50">
        <i class="pi pi-eye text-blue-600" style="font-size: 1.1rem"></i>
      </div>
      <h2 class="mb-1.5 text-base font-semibold text-slate-900">Welcome to WatchBot</h2>
      <p class="mx-auto mb-6 max-w-md text-xs leading-relaxed text-slate-500">
        WatchBot reads what your competitors publish, compares every move with your own offer, and writes a competitive
        intelligence brief for any week, month, quarter or year.
      </p>
      <ol class="mb-7 grid gap-2 text-left sm:grid-cols-2">
        @for (step of steps; track step.title; let i = $index) {
          <li class="flex gap-2.5 rounded-lg bg-slate-50 px-3 py-2.5">
            <span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-600 text-[0.6rem] font-bold text-white">{{ i + 1 }}</span>
            <span class="text-xs text-slate-600"><strong class="text-slate-800">{{ step.title }}</strong> {{ step.text }}</span>
          </li>
        }
      </ol>
      <div class="flex justify-center gap-2">
        <a routerLink="/settings/organizations" [queryParams]="{ new: 1 }" class="btn-primary"><i class="pi pi-plus" style="font-size: 0.65rem"></i> Create organization</a>
        <a routerLink="/guide" class="btn-secondary">How it works</a>
      </div>
    </div>
  `,
})
export class NoOrgNoticeComponent {
  protected readonly steps = [
    { title: 'Describe your company:', text: 'what you sell, what makes you different, who you sell to.' },
    { title: 'Add competitors:', text: 'and where to read them (blog, newsroom, releases).' },
    { title: 'Connect the AI:', text: 'paste an API key; one AI writes every card and brief.' },
    { title: 'Run an analysis:', text: 'for any week, month, quarter, year or dates you choose.' },
  ];
}
