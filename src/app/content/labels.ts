/** Display names and short explanations for the backend's vocabularies, in one place. */

import { Category, Level, Preset, Team, Verdict } from '../models/api.models';

export const PRESETS: Record<Preset, { label: string; hint: string }> = {
  week: { label: 'Week', hint: 'What moved this week and what needs a same-week response.' },
  month: { label: 'Month', hint: "The month's story: who gained ground, which themes repeat, what is coming." },
  quarter: { label: 'Quarter', hint: 'How competitors changed versus you, and what it means next quarter.' },
  year: { label: 'Year', hint: 'How the market shifted, who rose and fell, what it means for next year.' },
  custom: { label: 'Custom dates', hint: 'Any start and end day.' },
};
export const PRESET_ORDER: Preset[] = ['week', 'month', 'quarter', 'year', 'custom'];
/** "Monthly run" etc. in brief headers and the history list. */
export const PRESET_ADJECTIVE: Record<Preset, string> = { week: 'Weekly', month: 'Monthly', quarter: 'Quarterly', year: 'Yearly', custom: 'Custom' };

/** Threat levels as the brief names them. Classes follow the example brief's palette. */
export const LEVELS: Record<Level, { label: string; range: string; text: string; pill: string; filter: number }> = {
  critical: { label: 'Critical', range: '5', text: 'text-red-600', pill: 'bg-red-50 text-red-600', filter: 5 },
  high: { label: 'High', range: '4', text: 'text-orange-600', pill: 'bg-orange-50 text-orange-600', filter: 4 },
  watch: { label: 'Watch', range: '3', text: 'text-yellow-600', pill: 'bg-yellow-50 text-yellow-700', filter: 3 },
  low: { label: 'Low', range: '1-2', text: 'text-slate-700', pill: 'bg-lime-50 text-lime-700', filter: 1 },
};
export const LEVEL_ORDER: Level[] = ['critical', 'high', 'watch', 'low'];

export function threatPill(threat: number): string {
  return threat >= 5 ? LEVELS.critical.pill : threat === 4 ? LEVELS.high.pill : threat === 3 ? LEVELS.watch.pill : threat === 2 ? LEVELS.low.pill : 'bg-slate-100 text-slate-500';
}

export const CATEGORIES: Record<Category, { label: string; chip: string; hint: string }> = {
  product: { label: 'Product', chip: 'bg-blue-50 text-blue-700', hint: 'Launches, releases, features.' },
  strategy: { label: 'Strategy', chip: 'bg-cyan-50 text-cyan-700', hint: 'Positioning, pricing, acquisitions, leadership statements.' },
  partnership: { label: 'Partnership', chip: 'bg-emerald-50 text-emerald-700', hint: 'Integrations, alliances, channel deals.' },
  analyst: { label: 'Analyst', chip: 'bg-pink-50 text-pink-700', hint: 'Forrester, Gartner, awards and rankings.' },
  methodology: { label: 'Methodology', chip: 'bg-teal-50 text-teal-700', hint: 'White papers, research, how they model.' },
  customer: { label: 'Customer', chip: 'bg-amber-50 text-amber-700', hint: 'Named wins and case studies.' },
  event: { label: 'Event', chip: 'bg-slate-100 text-slate-600', hint: 'Conferences and webinars.' },
};
export const CATEGORY_ORDER: Category[] = ['product', 'strategy', 'partnership', 'analyst', 'methodology', 'customer', 'event'];

export const VERDICTS: Record<Verdict, { chip: string; hint: string }> = {
  win: { chip: 'bg-green-50 text-green-700', hint: 'We are ahead.' },
  gap: { chip: 'bg-red-50 text-red-700', hint: 'They have something we lack.' },
  parity: { chip: 'bg-yellow-50 text-yellow-700', hint: 'We both have it.' },
  watch: { chip: 'bg-slate-100 text-slate-600', hint: 'Too early to call.' },
};

export function verdictLabel(verdict: Verdict, company: string): string {
  return verdict === 'win' ? `${company.toUpperCase()} WINS` : verdict.toUpperCase();
}

export const TEAMS: Record<Team, string> = {
  product: 'Product team',
  sales: 'Sales & PMM team',
  marketing: 'Marketing team',
  leadership: 'Leadership',
};

export const PRIORITY_LABEL: Record<'high' | 'medium' | 'low', { label: string; chip: string }> = {
  high: { label: 'HIGH', chip: 'text-red-600' },
  medium: { label: 'MED', chip: 'text-amber-600' },
  low: { label: 'LOW', chip: 'text-slate-500' },
};

export const SEGMENTS = ['Enterprise software & SaaS', 'Analytics consultancies & hybrid', 'Open-source & tech', 'Other'];

export const PRIORITIES: Record<number, { label: string; hint: string }> = {
  1: { label: 'Core rival', hint: 'Watched most closely; listed first.' },
  2: { label: 'Watch', hint: 'Regular competitor.' },
  3: { label: 'Peripheral', hint: 'Occasional overlap.' },
};

export const SOURCE_KINDS: Record<string, { label: string; hint: string }> = {
  auto: { label: 'Auto-detect', hint: 'Tries a feed, then the feed the page advertises, then the page’s links, then the site’s sitemap.' },
  rss: { label: 'RSS / Atom feed', hint: 'Best: titles, dates and summaries come straight from the site. GitHub release feeds work too.' },
  sitemap: { label: 'Sitemap', hint: 'For sites without a feed. Use the pattern to keep only blog/news URLs.' },
  html: { label: 'Listing page', hint: 'Reads the links on a blog index page. Use the pattern when articles live elsewhere (e.g. /articles/).' },
};

export const THREAT_LABELS = ['', 'Minimal', 'Low', 'Moderate', 'High', 'Critical'];

/** How each role is named and explained in the app (matches the backend's ROLE_INFO). */
export const ROLE_LABELS: Record<'admin' | 'marketing' | 'executive', string> = {
  admin: 'Admin',
  marketing: 'Marketing',
  executive: 'Executive',
};

export const ROLE_DESCRIPTIONS: Record<'admin' | 'marketing' | 'executive', string> = {
  admin: 'Everything, including the AI connection, users and the activity log.',
  marketing: "Sets up organizations and competitors, runs analyses and reads briefs. Sees the AI setup but can't change it.",
  executive: 'Reads briefs, competitors and the company profile.',
};
