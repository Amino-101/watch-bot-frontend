import { ChangeDetectionStrategy, Component, computed, input, model, signal } from '@angular/core';

import { SelectComponent, SelectOption } from '../../components/select.component';
import { CATEGORIES, CATEGORY_ORDER, LEVELS, LEVEL_ORDER, VERDICTS, threatPill, verdictLabel } from '../../content/labels';
import { Brief, NewsCard, Verdict } from '../../models/api.models';
import { HostPipe } from '../../ui/pipes';
import { CardFilter, NO_FILTER, categoryLook, filterCards, filterPill, originNote, routineCount } from './brief.utils';

/** The competitor news matrix: filters, then one expandable card per piece of news. */
@Component({
  selector: 'app-news-matrix',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HostPipe, SelectComponent],
  host: { class: 'block' },
  template: `
    @let b = brief();
    @let f = filter();
    <h2 class="mini-caps mb-3 flex items-center gap-2">News <span class="chip-neutral">{{ visible().length }}</span></h2>
    <div class="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filter the news">
      <button type="button" [class]="pill(f.level === 'all')" [attr.aria-pressed]="f.level === 'all'" (click)="set({ level: 'all' })">All levels</button>
      @for (lv of levelsPresent(); track lv) {
        <button type="button" [class]="pill(f.level === lv)" [attr.aria-pressed]="f.level === lv" (click)="set({ level: f.level === lv ? 'all' : lv })">
          {{ levels[lv].label }}
        </button>
      }
      <div class="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto">
        @if (categoryOptions().length > 2) {
          <app-select class="min-w-0 flex-1 sm:w-40 sm:flex-none" [options]="categoryOptions()" [value]="f.category" (valueChange)="set({ category: $any($event) ?? 'all' })" />
        }
        @if (competitorOptions().length > 2) {
          <app-select class="min-w-0 flex-1 sm:w-48 sm:flex-none" [options]="competitorOptions()" [value]="f.competitor" (valueChange)="set({ competitor: $event ?? '' })" />
        }
      </div>
    </div>

    <div class="mb-3 flex flex-col gap-2">
      @for (c of visible(); track c.ref) {
        @let isOpen = openRefs().has(c.ref);
        <article class="card transition-colors hover:border-slate-300">
          <button
            type="button"
            class="grid w-full cursor-pointer grid-cols-[1fr_auto] gap-x-4 gap-y-1 rounded-xl px-4 py-3.5 text-left focus-visible:outline-2 focus-visible:outline-blue-400 sm:px-5"
            [attr.aria-expanded]="isOpen"
            [attr.aria-controls]="'card-' + c.ref"
            (click)="toggle(c.ref)"
          >
            <span class="min-w-0 text-sm font-semibold text-slate-900">{{ c.competitor }}</span>
            <span class="rounded-full px-2 py-0.5 text-[0.65rem] font-bold whitespace-nowrap tabular-nums" [class]="threatPill(c.threat)">{{ levels[c.level].label.toUpperCase() }} {{ c.threat }}/5</span>
            <span class="col-span-2 text-xs break-words text-slate-600">{{ c.headline }}</span>
            <span class="col-span-2 mt-1 flex flex-wrap items-center gap-1.5">
              <span class="rounded px-1.5 py-0.5 text-[0.6rem] font-bold tracking-wide uppercase" [class]="cat(c.category).chip">{{ cat(c.category).label }}</span>
              @if (c.change === 'new') {
                <span class="rounded bg-blue-600 px-1.5 py-0.5 text-[0.6rem] font-bold tracking-wide text-white uppercase" title="Not in the previous brief">New</span>
              } @else if (c.change === 'escalated') {
                <span class="rounded bg-orange-500 px-1.5 py-0.5 text-[0.6rem] font-bold tracking-wide text-white uppercase" title="Higher threat than in the previous brief">Escalated</span>
              }
              @if (c.standing) {
                <span class="rounded bg-slate-100 px-1.5 py-0.5 text-[0.6rem] font-bold tracking-wide text-slate-500 uppercase" title="Important news from before this period">Standing</span>
              }
              <span class="text-[0.7rem] text-slate-400">{{ c.date }}</span>
              <i class="pi ml-auto text-slate-300" [class]="isOpen ? 'pi-chevron-up' : 'pi-chevron-down'" style="font-size: 0.6rem" aria-hidden="true"></i>
            </span>
          </button>
          @if (isOpen) {
            <div [id]="'card-' + c.ref" class="space-y-3 border-t border-slate-100 px-4 pt-3 pb-4 text-xs leading-relaxed break-words text-slate-600 sm:px-5">
              @if (c.claim) {
                <div>
                  <h4 class="mini-caps mb-1 text-slate-700">What happened</h4>
                  <p>{{ c.claim }}</p>
                </div>
              }
              @if (c.our_equivalent) {
                <div>
                  <h4 class="mini-caps mb-1 text-slate-700">{{ b.company }} equivalent</h4>
                  <p>{{ c.our_equivalent }}</p>
                </div>
              }
              @if (c.deltas.length) {
                <div>
                  <h4 class="mini-caps mb-1 text-slate-700">Delta</h4>
                  <ul class="space-y-1">
                    @for (d of c.deltas; track $index) {
                      <li>
                        <span class="mr-1.5 rounded px-1.5 py-0.5 text-[0.6rem] font-bold" [class]="verdictChip(d.verdict)">{{ verdict(d.verdict) }}</span>{{ d.text }}
                      </li>
                    }
                  </ul>
                </div>
              }
              @if (c.sales_line) {
                <div>
                  <h4 class="mini-caps mb-1 text-slate-700">Sales line</h4>
                  <p class="italic">{{ c.sales_line }}</p>
                </div>
              }
              @if (c.themes.length || c.customers_named.length) {
                <div class="flex flex-wrap items-center gap-1.5">
                  @for (t of c.themes; track t) {
                    <span class="chip-blue">{{ t }}</span>
                  }
                  @for (n of c.customers_named; track n) {
                    <span class="chip-amber"><i class="pi pi-briefcase" style="font-size: 0.55rem"></i> {{ n }}</span>
                  }
                </div>
              }
              @if (c.sources.length) {
                <div>
                  <h4 class="mini-caps mb-1 text-slate-700">Sources</h4>
                  <ul class="space-y-0.5">
                    @for (s of c.sources; track s.url) {
                      <li>
                        <a class="text-blue-600 hover:underline" [href]="s.url" target="_blank" rel="noopener noreferrer">{{ s.title }}</a>
                        <span class="text-slate-400"> · {{ s.url | host }}{{ originNote(c) }}</span>
                      </li>
                    }
                  </ul>
                </div>
              }
            </div>
          }
        </article>
      } @empty {
        <div class="card px-6 py-10 text-center text-xs text-slate-500">
          @if (b.cards.length) {
            No news matches this filter.
            <button type="button" class="ml-1 font-semibold text-blue-600 hover:underline" (click)="filter.set(noFilter)">Show all</button>
          } @else {
            No competitor news was found for this period.
          }
        </div>
      }
    </div>
    @if (routine() && !f.routine && f.level !== 'low') {
      <button type="button" class="mb-2 text-xs font-semibold text-blue-600 hover:underline" (click)="set({ routine: true })">
        Show {{ routine() }} routine item{{ routine() === 1 ? '' : 's' }} (tips, recaps, minor posts)
      </button>
    } @else if (routine() && f.routine) {
      <button type="button" class="mb-2 text-xs font-semibold text-slate-500 hover:underline" (click)="set({ routine: false })">Hide routine items</button>
    }
    @if (b.quiet.length) {
      <p class="text-[0.7rem] text-slate-400">No activity captured for: {{ b.quiet.join(', ') }}</p>
    }
  `,
})
export class NewsMatrixComponent {
  readonly brief = input.required<Brief>();
  readonly filter = model.required<CardFilter>();

  protected readonly levels = LEVELS;
  protected readonly categories = CATEGORIES;
  protected readonly pill = filterPill;
  protected readonly threatPill = threatPill;
  protected readonly cat = categoryLook;
  protected readonly originNote = originNote;
  protected readonly openRefs = signal(new Set<string>());

  protected readonly levelsPresent = computed(() => LEVEL_ORDER.filter((lv) => this.brief().cards.some((c) => c.level === lv)));
  protected readonly categoriesPresent = computed(() => CATEGORY_ORDER.filter((cat) => this.brief().cards.some((c) => c.category === cat)));
  protected readonly competitorOptions = computed<SelectOption[]>(() => {
    const names = [...new Set(this.brief().cards.map((c) => c.competitor))].sort();
    return [{ value: '', label: 'All competitors' }, ...names.map((n) => ({ value: n, label: n }))];
  });
  protected readonly categoryOptions = computed<SelectOption[]>(() => [
    { value: 'all', label: 'All categories' },
    ...this.categoriesPresent().map((c) => ({ value: c, label: CATEGORIES[c].label })),
  ]);
  protected readonly visible = computed<NewsCard[]>(() => filterCards(this.brief().cards, this.filter()));
  protected readonly routine = computed(() => routineCount(this.brief().cards));
  protected readonly noFilter = NO_FILTER;

  protected set(change: Partial<CardFilter>): void {
    this.filter.update((f) => ({ ...f, ...change }));
  }

  protected toggle(ref: string): void {
    this.openRefs.update((set) => {
      const next = new Set(set);
      if (next.has(ref)) next.delete(ref);
      else next.add(ref);
      return next;
    });
  }

  protected verdict(v: Verdict): string {
    return verdictLabel(v, this.brief().company);
  }

  protected verdictChip(v: Verdict): string {
    return VERDICTS[v]?.chip ?? VERDICTS.watch.chip;
  }
}
