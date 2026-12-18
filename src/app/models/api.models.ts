/** Mirrors the backend schemas (app/schemas). Dates are ISO strings. */

export type LLMProvider = 'openai' | 'anthropic' | 'google' | 'perplexity' | (string & {});
export type JobStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
export type SourceKind = 'auto' | 'rss' | 'sitemap' | 'html';

export const isActiveStatus = (s: JobStatus | string) => s === 'pending' || s === 'running';

export interface Source {
  id: string;
  competitor_id: string;
  label: string;
  url: string;
  kind: SourceKind;
  include_pattern: string | null;
  is_active: boolean;
  last_checked_at: string | null;
  last_status: 'never' | 'ok' | 'error';
  last_error: string | null;
  resolved: string | null;
  last_item_count: number;
  seeded: boolean;
}

export interface SourceInput {
  label: string;
  url: string;
  kind: SourceKind;
  include_pattern: string | null;
  is_active?: boolean;
}

export interface CompetitorStats {
  items_total: number;
  items_30d: number;
  last_item_at: string | null;
  /** Highest threat the analyst gave any item in the last 90 days. */
  max_threat_90d: number | null;
}

export interface Competitor {
  id: string;
  organization_id: string;
  name: string;
  segment: string;
  website: string | null;
  description: string | null;
  watch_notes: string | null;
  priority: 1 | 2 | 3;
  is_active: boolean;
  created_at: string;
  sources: Source[];
  stats: CompetitorStats;
}

export type CompetitorInput = Pick<Competitor, 'name' | 'segment' | 'website' | 'description' | 'watch_notes' | 'priority' | 'is_active'>;

export interface PreviewItem {
  url: string;
  title: string;
  published_at: string | null;
  date_source: string;
  snippet: string | null;
}

export interface SourceTestResult {
  ok: boolean;
  kind: SourceKind | null;
  resolved_url: string | null;
  count: number;
  dated: number;
  items: PreviewItem[];
  error: string | null;
}

// ---------------------------------------------------------------- accounts (same shapes as RankBot)

export type Role = 'admin' | 'marketing' | 'executive';

/** What a role may do; the API enforces it, the UI hides what isn't allowed. */
export type Permission =
  | 'orgs:read'
  | 'orgs:write'
  | 'results:read'
  | 'sources:write'
  | 'runs:start'
  | 'analyst:read'
  | 'analyst:write'
  | 'users:manage'
  | 'activity:read';

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  is_active: boolean;
  must_change_password: boolean;
  auth_provider: string;
  last_login_at: string | null;
  created_at: string;
  /** Temporarily locked after too many wrong passwords. */
  locked: boolean;
}

export interface Me extends User {
  permissions: Permission[];
}

export interface RoleInfo {
  id: Role;
  label: string;
  description: string;
  permissions: Permission[];
}

export interface UserCreate {
  email: string;
  full_name: string;
  role: Role;
}

export interface UserCreated {
  user: User;
  temporary_password: string;
}

export interface ActivityEvent {
  id: string;
  created_at: string;
  actor_email: string | null;
  action: string;
  target_type: string | null;
  target_id: string | null;
  summary: string;
  details: Record<string, unknown> | null;
  ip: string | null;
}

export interface ActivityPage {
  items: ActivityEvent[];
  total: number;
}

export interface Member {
  user_id: string;
  email: string;
  full_name: string;
  /** The account's app-wide role, for context. */
  user_role: Role;
  role: 'owner' | 'member';
  created_at: string;
}

// ---------------------------------------------------------------- organizations

export interface PlaybookEntry {
  claim: string;
  response: string;
}

/** The company we analyse the market for. Everything the brief says about "us" comes from here. */
export interface OrganizationInput {
  name: string;
  company: string;
  website: string | null;
  market: string;
  offering: string;
  strengths: string[];
  segments: string[];
  themes: string[];
  our_terms: string[];
  playbook: PlaybookEntry[];
}

export type OrgRole = 'owner' | 'member';
/** Automatic briefs: last week's every Monday, last month's on the 1st. */
export type Schedule = 'off' | 'weekly' | 'monthly';

export interface Organization extends OrganizationInput {
  id: string;
  /** Your role here; null for an admin who isn't a member. */
  my_role: OrgRole | null;
  schedule: Schedule;
  created_at: string;
  updated_at: string | null;
  competitors_count: number;
  sources_count: number;
  runs_count: number;
}

export interface ImportResult {
  dry_run: boolean;
  competitors_created: number;
  competitors_updated: number;
  sources_created: number;
  sources_skipped: number;
  profile_updated: boolean;
  /** What the import does to each competitor (dry runs show it before anything is saved). */
  plan: ImportPlanRow[];
}

export interface ImportPlanRow {
  name: string;
  action: 'create' | 'update';
  sources_new: string[];
  sources_skipped: number;
}

// ---------------------------------------------------------------- analysis runs and briefs

export type Preset = 'week' | 'month' | 'quarter' | 'year' | 'custom';
export type Category = 'product' | 'strategy' | 'partnership' | 'analyst' | 'methodology' | 'customer' | 'event';
export type Verdict = 'gap' | 'parity' | 'win' | 'watch';
export type Level = 'critical' | 'high' | 'watch' | 'low';
export type Team = 'product' | 'sales' | 'marketing' | 'leadership';

export interface RunCreate {
  preset: Preset;
  /** 2026-W46, 2026-11, 2026-Q4, 2026; the current period when null. */
  period_key?: string | null;
  /** Custom period, both days included (YYYY-MM-DD). */
  start?: string | null;
  end?: string | null;
  /** The rest has sensible defaults on the server (every competitor, web search when available). */
  competitor_ids?: string[] | null;
  categories?: Category[] | null;
  min_threat?: number;
  include_standing?: boolean;
  refresh_sources?: boolean;
  web_search?: boolean | null;
}

export interface RunFilters {
  competitor_ids: string[] | null;
  categories: Category[] | null;
  min_threat: number;
  include_standing: boolean;
  period_key: string;
}

export interface SourceLogEntry {
  source_id: string;
  competitor?: string;
  label?: string;
  status: 'queued' | 'ok' | 'error';
  found?: number;
  new?: number;
  baseline?: number;
  error?: string | null;
  resolved?: string | null;
}

export interface RunSummary {
  id: string;
  organization_id: string;
  preset: Preset;
  period_label: string;
  period_start: string;
  period_end: string;
  filters: RunFilters;
  refresh_sources: boolean;
  web_search: boolean;
  trigger: 'manual' | 'schedule';
  status: JobStatus;
  phase: 'queued' | 'fetching' | 'searching' | 'analyzing' | 'writing' | 'done';
  created_at: string;
  finished_at: string | null;
  sources_total: number;
  sources_done: number;
  sources_failed: number;
  items_found: number;
  items_new: number;
  sweep_new: number;
  to_analyze: number;
  analyzed: number;
  analyze_failed: number;
  notes: string[];
  error: string | null;
  model: string | null;
  counts: Partial<Record<Level, number>>;
  cards: number;
}

export interface Delta {
  verdict: Verdict;
  text: string;
}

export interface NewsCard {
  ref: string;
  item_id: string;
  competitor: string;
  competitor_id: string | null;
  headline: string;
  date: string;
  event_at: string;
  category: Category;
  threat: number;
  level: Level;
  claim: string;
  our_equivalent: string;
  deltas: Delta[];
  themes: string[];
  customers_named: string[];
  sales_line: string;
  /** Important news from before the period, carried into this brief. */
  standing: boolean;
  /** Compared with the previous brief of the same kind: new item, or a higher threat than then. */
  change?: 'new' | 'escalated' | null;
  origin: 'source' | 'ai_sweep' | 'market' | 'manual';
  sources: { title: string; url: string }[];
}

export interface KeyFigure {
  value: string;
  label: string;
  ref: string;
}

export interface DeepDive {
  title: string;
  them_label: string;
  them: string;
  us_label: string;
  us: string;
  verdict: Verdict;
  verdict_text: string;
  refs: string[];
}

export interface TeamRecs {
  team: Team;
  items: { priority: 'high' | 'medium' | 'low'; lead: string; text: string }[];
}

export interface CompetitorRow {
  competitor: string;
  cards: number;
  top_threat: number;
  gaps: number;
  wins: number;
}

export interface Brief {
  company: string;
  snapshot: string;
  key_figures: KeyFigure[];
  counts: Record<Level, number>;
  cards: NewsCard[];
  deep_dives: DeepDive[];
  recommendations: TeamRecs[];
  watch_next: string[];
  competitors: CompetitorRow[];
  quiet: string[];
  changes?: BriefChanges | null;
}

export interface BriefChanges {
  previous_id: string;
  previous_label: string;
  previous_at: string;
  new: number;
  escalated: number;
  dropped: { competitor: string; headline: string; threat: number }[];
}

export interface RunDetail extends RunSummary {
  log: SourceLogEntry[];
  content: Brief | null;
  stats: { items_in_period?: number; analysed?: number; cards?: number; standing?: number; by_origin?: Record<string, number> };
  prompt_version: string | null;
}

export interface PeriodOption {
  key: string;
  label: string;
  current: boolean;
}

// ---------------------------------------------------------------- AI connection

export interface ProviderInfo {
  id: LLMProvider;
  label: string;
  description: string;
  suggested_models: string[];
  free_tier_models: string[];
  key_url: string;
  supports_web_search: boolean;
}

export type Effort = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

export interface AnalystInfo {
  provider: LLMProvider;
  model: string;
  prompt_version: string;
  configured: boolean;
  source: 'app' | 'env';
  api_key_last4: string | null;
  effort: Effort;
  backends: string[];
  can_search: boolean;
  updated_at: string | null;
  error: string | null;
}

export interface AnalystConfigUpdate {
  provider: string;
  model: string;
  api_key?: string | null;
  effort: Effort;
}

export interface AnalystTestResult {
  model: string;
  seconds: number;
  threat: number;
  category: Category;
  headline: string;
}

/** "Check the analyst": test items with a known right answer, carded by the analyst in use. */
export interface CalibrationResult {
  model: string;
  prompt_version: string;
  passed: number;
  total: number;
  seconds: number;
  cases: { key: string; label: string; expected: string; passed: boolean; got: string }[];
}
