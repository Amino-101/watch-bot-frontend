import { CATEGORIES } from '../../content/labels';
import { Category, Level, NewsCard, RunDetail } from '../../models/api.models';

/** How the reader narrows the news: a threat level, a category, a competitor, and whether to show
 *  routine items (threat 1), which are hidden unless asked for. */
export interface CardFilter {
  level: Level | 'all';
  category: Category | 'all';
  competitor: string;
  routine: boolean;
}

export const NO_FILTER: CardFilter = { level: 'all', category: 'all', competitor: '', routine: false };

/** "MMM" from "Marketing mix modelling (MMM) software", like the backend's brief_title. */
export function briefTitle(market: string | null | undefined): string {
  const m = /\(([^)]*)\)/.exec(market ?? '');
  const short = m ? m[1].trim() : '';
  return `${short && short.length <= 12 ? short + ' ' : ''}Competitive Intelligence Brief`;
}

/** The cards a filter leaves. Routine items show only when asked for, or when "Low" is picked. */
export function filterCards(cards: NewsCard[], f: CardFilter): NewsCard[] {
  return cards.filter(
    (c) =>
      (f.level === 'all' || c.level === f.level) &&
      (f.category === 'all' || c.category === f.category) &&
      (!f.competitor || c.competitor === f.competitor) &&
      (c.threat > 1 || f.routine || f.level === 'low'),
  );
}

/** Routine items (threat 1) that the default view hides. */
export function routineCount(cards: NewsCard[]): number {
  return cards.filter((c) => c.threat <= 1).length;
}

/** Category look, tolerating a category this version doesn't know. */
export function categoryLook(c: string): { label: string; chip: string } {
  return CATEGORIES[c as Category] ?? { label: c, chip: 'bg-slate-100 text-slate-600' };
}

const ORIGINS: Record<string, string> = { source: 'sources', ai_sweep: 'web search', market: 'market search', manual: 'added by hand' };

/** "12 sources · 3 web search": where a brief's items came from. */
export function originsText(r: RunDetail): string {
  const entries = Object.entries(r.stats.by_origin ?? {});
  return entries.length ? entries.map(([k, v]) => `${v} ${ORIGINS[k] ?? k}`).join(' · ') : '—';
}

/** Said after a source link when the item wasn't read from a watched source. */
export function originNote(c: NewsCard): string {
  return c.origin === 'ai_sweep' ? ' · found by web search' : c.origin === 'market' ? ' · market search' : '';
}

/** Classes for a filter pill in the news matrix. */
export function filterPill(on: boolean): string {
  return (
    'inline-flex h-8 cursor-pointer items-center rounded-full border px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-blue-400 sm:h-7 ' +
    (on ? 'border-blue-600 bg-blue-600 font-semibold text-white' : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900')
  );
}
