import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, exhaustMap, takeWhile, timer } from 'rxjs';

import {
  AnalystConfigUpdate,
  AnalystInfo,
  ActivityPage,
  AnalystTestResult,
  CalibrationResult,
  Competitor,
  CompetitorInput,
  ImportResult,
  Me,
  Member,
  OrgRole,
  Organization,
  OrganizationInput,
  PeriodOption,
  Preset,
  ProviderInfo,
  Role,
  RoleInfo,
  RunCreate,
  RunDetail,
  RunSummary,
  Schedule,
  Source,
  SourceInput,
  SourceTestResult,
  User,
  UserCreate,
  UserCreated,
  isActiveStatus,
} from '../models/api.models';

/** Same-origin in dev via proxy.conf.json; put the API behind the same host in production. */
export const API_BASE = '/api/v1';

/** Turns FastAPI error payloads (`detail` string or validation list) into one readable line. */
export function apiErrorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    const detail = err.error?.detail;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail)) return detail.map((d) => `${d.loc?.slice(1).join('.')}: ${d.msg}`).join('; ');
    if (err.status === 0) return 'Cannot reach the API. Is the backend running on port 8010?';
    return `${err.status} ${err.statusText}`;
  }
  return String(err);
}

function params(query: object): HttpParams {
  let p = new HttpParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === null || value === undefined || value === '') continue;
    if (Array.isArray(value)) value.forEach((v) => (p = p.append(key, String(v))));
    else p = p.set(key, String(value));
  }
  return p;
}

@Injectable({ providedIn: 'root' })
export class AuthApi {
  private http = inject(HttpClient);
  setupStatus = () => this.http.get<{ needs_setup: boolean }>(`${API_BASE}/auth/setup-status`);
  setup = (body: { email: string; full_name: string; password: string }) => this.http.post<Me>(`${API_BASE}/auth/setup`, body);
  login = (body: { email: string; password: string }) => this.http.post<Me>(`${API_BASE}/auth/login`, body);
  logout = () => this.http.post<void>(`${API_BASE}/auth/logout`, {});
  me = () => this.http.get<Me>(`${API_BASE}/auth/me`);
  changePassword = (body: { current_password: string; new_password: string }) =>
    this.http.post<Me>(`${API_BASE}/auth/change-password`, body);
}

@Injectable({ providedIn: 'root' })
export class UserApi {
  private http = inject(HttpClient);
  roles = () => this.http.get<RoleInfo[]>(`${API_BASE}/roles`);
  list = () => this.http.get<User[]>(`${API_BASE}/users`);
  create = (body: UserCreate) => this.http.post<UserCreated>(`${API_BASE}/users`, body);
  update = (id: string, body: { full_name?: string; role?: Role; is_active?: boolean }) =>
    this.http.patch<User>(`${API_BASE}/users/${id}`, body);
  resetPassword = (id: string) => this.http.post<{ temporary_password: string }>(`${API_BASE}/users/${id}/reset-password`, {});
  unlock = (id: string) => this.http.post<User>(`${API_BASE}/users/${id}/unlock`, {});
  activity = (params: { limit: number; offset: number; action?: string; q?: string }) =>
    this.http.get<ActivityPage>(`${API_BASE}/activity`, {
      params: Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== '')) as Record<string, string | number>,
    });
}

@Injectable({ providedIn: 'root' })
export class OrgApi {
  private http = inject(HttpClient);
  list = () => this.http.get<Organization[]>(`${API_BASE}/orgs`);
  get = (id: string) => this.http.get<Organization>(`${API_BASE}/orgs/${id}`);
  create = (body: OrganizationInput) => this.http.post<Organization>(`${API_BASE}/orgs`, body);
  update = (id: string, body: Partial<OrganizationInput> & { schedule?: Schedule }) => this.http.patch<Organization>(`${API_BASE}/orgs/${id}`, body);
  remove = (id: string) => this.http.delete<void>(`${API_BASE}/orgs/${id}`);
  /** Bulk add/update competitors and sources (optionally the profile), all or nothing; `dry_run` only counts. */
  importWatchlist = (orgId: string, payload: object, dryRun = false) =>
    this.http.post<ImportResult>(`${API_BASE}/orgs/${orgId}/import`, { ...payload, dry_run: dryRun });
  exportWatchlist = (orgId: string) => this.http.get<object>(`${API_BASE}/orgs/${orgId}/export`);
  members = (orgId: string) => this.http.get<Member[]>(`${API_BASE}/orgs/${orgId}/members`);
  /** Adds an existing user by email (404 when nobody has that email). */
  addMember = (orgId: string, body: { email: string; role: OrgRole }) => this.http.post<Member>(`${API_BASE}/orgs/${orgId}/members`, body);
  updateMember = (orgId: string, userId: string, role: OrgRole) => this.http.patch<Member>(`${API_BASE}/orgs/${orgId}/members/${userId}`, { role });
  removeMember = (orgId: string, userId: string) => this.http.delete<void>(`${API_BASE}/orgs/${orgId}/members/${userId}`);
  /** The demo starter shipped with WatchBot (examples/starter.json). */
  /** A ready-made prompt for an AI assistant; its JSON answer goes back into importWatchlist. */
  importPrompt = (orgId: string, part: 'competitors' | 'profile' | 'all') =>
    this.http.get<{ prompt: string; schema: object }>(`${API_BASE}/orgs/${orgId}/import/prompt`, { params: { part } });
  starter = () => this.http.get<{ organization: OrganizationInput; competitors: object[] }>(`${API_BASE}/import/starter`);
}

@Injectable({ providedIn: 'root' })
export class CompetitorApi {
  private http = inject(HttpClient);
  list = (orgId: string) => this.http.get<Competitor[]>(`${API_BASE}/orgs/${orgId}/competitors`);
  get = (id: string) => this.http.get<Competitor>(`${API_BASE}/competitors/${id}`);
  create = (orgId: string, body: CompetitorInput & { sources?: SourceInput[] }) => this.http.post<Competitor>(`${API_BASE}/orgs/${orgId}/competitors`, body);
  update = (id: string, body: Partial<CompetitorInput>) => this.http.patch<Competitor>(`${API_BASE}/competitors/${id}`, body);
  remove = (id: string) => this.http.delete<void>(`${API_BASE}/competitors/${id}`);

  addSource = (competitorId: string, body: SourceInput) => this.http.post<Source>(`${API_BASE}/competitors/${competitorId}/sources`, body);
  updateSource = (id: string, body: Partial<SourceInput>) => this.http.patch<Source>(`${API_BASE}/sources/${id}`, body);
  removeSource = (id: string) => this.http.delete<void>(`${API_BASE}/sources/${id}`);
  /** Reads a source without saving anything. */
  testSource = (body: Pick<SourceInput, 'url' | 'kind' | 'include_pattern'>) => this.http.post<SourceTestResult>(`${API_BASE}/sources/test`, body);
}

@Injectable({ providedIn: 'root' })
export class RunApi {
  private http = inject(HttpClient);
  start = (orgId: string, body: RunCreate) => this.http.post<RunSummary>(`${API_BASE}/orgs/${orgId}/runs`, body);
  list = (orgId: string, limit = 100) => this.http.get<RunSummary[]>(`${API_BASE}/orgs/${orgId}/runs`, { params: params({ limit }) });
  get = (id: string) => this.http.get<RunDetail>(`${API_BASE}/runs/${id}`);
  remove = (id: string) => this.http.delete<void>(`${API_BASE}/runs/${id}`);
  /** Stops a queued or running analysis (409 once it has finished); what was done is kept. */
  cancel = (id: string) => this.http.post<RunSummary>(`${API_BASE}/runs/${id}/cancel`, {});
  /** Queues a new analysis with the same period, filters and options. */
  rerun = (id: string) => this.http.post<RunSummary>(`${API_BASE}/runs/${id}/rerun`, {});
  markdown = (id: string) => this.http.get(`${API_BASE}/runs/${id}/markdown`, { responseType: 'text' });
  /** A link (not a request): the standalone HTML brief, to open or download. */
  htmlUrl = (id: string, download = false) => `${API_BASE}/runs/${id}/html${download ? '?download=true' : ''}`;
  periods = (orgId: string, preset: Exclude<Preset, 'custom'>, count = 12) =>
    this.http.get<PeriodOption[]>(`${API_BASE}/orgs/${orgId}/periods`, { params: params({ preset, count }) });

  /** Polls a run until it finishes, emitting every snapshot including the final one. */
  watch(id: string, intervalMs = 1500): Observable<RunDetail> {
    return timer(0, intervalMs).pipe(
      exhaustMap(() => this.get(id)),
      takeWhile((r) => isActiveStatus(r.status), true),
    );
  }
}

@Injectable({ providedIn: 'root' })
export class MetaApi {
  private http = inject(HttpClient);
  providers = () => this.http.get<ProviderInfo[]>(`${API_BASE}/providers`);
  analyst = () => this.http.get<AnalystInfo>(`${API_BASE}/analyst`);
  saveAnalyst = (body: AnalystConfigUpdate) => this.http.put<AnalystInfo>(`${API_BASE}/analyst`, body);
  /** Writes a card for one made-up item with the analyst described (not saved). */
  testAnalyst = (body: AnalystConfigUpdate) => this.http.post<AnalystTestResult>(`${API_BASE}/analyst/test`, body);
  /** Forgets the analyst saved in the app; the backend .env values apply again. */
  resetAnalyst = () => this.http.delete<AnalystInfo>(`${API_BASE}/analyst`);
  /** Cards a handful of test items whose right answer is known, with the analyst in use. */
  calibrateAnalyst = () => this.http.post<CalibrationResult>(`${API_BASE}/analyst/calibrate`, {});
}
