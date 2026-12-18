import { ChangeDetectionStrategy, Component, computed, effect, inject, input, model, output, signal, untracked } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';

import { ImportResult, SourceKind } from '../models/api.models';
import { CompetitorApi, OrgApi, apiErrorMessage } from '../services/api.service';
import { ToastService } from '../services/toast.service';
import { ModalComponent } from './modal.component';
import { SegmentOption, SegmentedComponent } from './segmented.component';

export type ImportPart = 'competitors' | 'profile' | 'all';

interface SourceCheck {
  state: 'testing' | 'ok' | 'error' | 'untested';
  detail: string;
}

interface ParsedAnswer {
  payload: { organization?: Record<string, unknown>; competitors?: { name?: string; sources?: { url?: string; kind?: SourceKind; include_pattern?: string | null }[] }[] };
}

const PARTS: SegmentOption<ImportPart>[] = [
  { value: 'competitors', label: 'Competitors' },
  { value: 'profile', label: 'Company profile' },
  { value: 'all', label: 'Both' },
];
const ASSISTANTS = [
  { label: 'Claude', url: 'https://claude.ai/new' },
  { label: 'ChatGPT', url: 'https://chatgpt.com/' },
  { label: 'Gemini', url: 'https://gemini.google.com/app' },
];
/** New sources are test-read this many at a time. */
const TEST_LANES = 3;

/**
 * "Add with AI": copy a ready-made prompt into Claude, ChatGPT or Gemini, paste its JSON answer
 * back, see exactly what it would change (with each new source test-read), then apply it.
 * Nothing is saved before Apply: the preview is a server dry run.
 */
@Component({
  selector: 'app-ai-import',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, ModalComponent, SegmentedComponent],
  template: `
    <app-modal [(open)]="open" title="Add with AI" subtitle="Ask an AI assistant, paste its answer, check the preview, apply." icon="pi-sparkles" size="xl">
      <div class="grid grid-cols-[minmax(0,1fr)] gap-6 px-5 pt-1 pb-2">
        <!-- 1. Prompt -->
        <section>
          <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p class="flex items-center gap-2 text-xs font-semibold text-slate-800">
              <span class="flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-[0.6rem] text-white">1</span>
              Copy this prompt into an AI assistant
            </p>
            <app-segmented ariaLabel="What to add" [options]="parts" [value]="part()" (valueChange)="part.set($event)" />
          </div>
          <div class="relative rounded-lg border border-slate-200 bg-slate-50">
            <pre class="max-h-36 overflow-auto p-3 pr-28 font-mono text-[0.65rem] leading-relaxed whitespace-pre-wrap text-slate-600">{{ prompt() || 'Loading the prompt…' }}</pre>
            <button type="button" class="btn-primary absolute top-2 right-2 px-3 py-1.5" [disabled]="!prompt()" (click)="copyPrompt()">
              <i class="pi" [class]="copied() ? 'pi-check' : 'pi-copy'" style="font-size: 0.65rem"></i> {{ copied() ? 'Copied' : 'Copy' }}
            </button>
          </div>
          <p class="field-hint">
            Open
            @for (a of assistants; track a.label; let last = $last) {
              <a class="font-semibold text-blue-600 hover:underline" [href]="a.url" target="_blank" rel="noopener noreferrer">{{ a.label }}</a>{{ last ? '' : ', ' }}
            }
            and paste it. An assistant with web search gives better source links.
          </p>
        </section>

        <!-- 2. Answer -->
        <section>
          <label for="aiAnswer" class="mb-2 flex items-center gap-2 text-xs font-semibold text-slate-800">
            <span class="flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-[0.6rem] text-white">2</span>
            Paste the answer
          </label>
          <textarea
            id="aiAnswer"
            name="aiAnswer"
            class="form-input max-h-56 font-mono text-[0.7rem]"
            spellcheck="false"
            placeholder='{ "competitors": [ { "name": "…", "sources": [ { "url": "…", "kind": "rss" } ] } ] }'
            [ngModel]="answer()"
            (ngModelChange)="answer.set($event); preview.set(null); errors.set([])"
          ></textarea>
          @if (parseError(); as e) {
            <p class="mt-1.5 text-xs text-red-600" role="alert"><i class="pi pi-exclamation-circle mr-1" style="font-size: 0.65rem"></i>{{ e }}</p>
          }
          <div class="mt-2 flex justify-end">
            <button type="button" class="btn-secondary" [disabled]="!canPreview()" (click)="runPreview()">
              <i class="pi" [class]="previewing() ? 'pi-spin pi-spinner' : 'pi-eye'" style="font-size: 0.65rem"></i> Preview
            </button>
          </div>
        </section>

        <!-- 3. Preview -->
        @if (errors().length) {
          <section class="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800" role="alert">
            <p class="mb-1.5 font-semibold">The answer doesn't fit the format. Ask the assistant to fix these, or edit them above:</p>
            <ul class="grid gap-1">
              @for (e of errors(); track $index) {
                <li><span class="font-mono text-[0.65rem]">{{ e.path }}</span>: {{ e.message }}</li>
              }
            </ul>
          </section>
        }
        @if (preview(); as p) {
          <section>
            <p class="mb-2 flex items-center gap-2 text-xs font-semibold text-slate-800">
              <span class="flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-[0.6rem] text-white">3</span>
              Check what it adds
            </p>
            <p class="mb-2 text-xs text-slate-600">{{ summary() }}</p>
            @if (p.plan.length) {
              <div class="overflow-x-auto rounded-lg border border-slate-200">
                <table class="w-full min-w-[32rem] text-xs">
                  <thead class="bg-slate-50">
                    <tr>
                      <th class="ui-th">Competitor</th>
                      <th class="ui-th">Sources to add</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100">
                    @for (row of p.plan; track row.name) {
                      <tr>
                        <td class="ui-td w-48">
                          <span class="font-semibold text-slate-800">{{ row.name }}</span>
                          <span class="ml-1.5" [class]="row.action === 'create' ? 'chip-green' : 'chip-neutral'">{{ row.action === 'create' ? 'new' : 'update' }}</span>
                        </td>
                        <td class="ui-td">
                          @for (url of row.sources_new; track url) {
                            <div class="flex min-w-0 items-center gap-2 py-0.5">
                              @switch (checks()[url]?.state) {
                                @case ('testing') {
                                  <i class="pi pi-spin pi-spinner text-slate-400" style="font-size: 0.65rem" aria-label="Testing"></i>
                                }
                                @case ('ok') {
                                  <i class="pi pi-check-circle text-emerald-500" style="font-size: 0.7rem" aria-label="Works"></i>
                                }
                                @case ('error') {
                                  <i class="pi pi-times-circle text-red-500" style="font-size: 0.7rem" aria-label="Failed"></i>
                                }
                                @default {
                                  <i class="pi pi-minus-circle text-slate-300" style="font-size: 0.7rem" aria-label="Not tested"></i>
                                }
                              }
                              <span class="min-w-0 truncate font-mono text-[0.65rem] text-slate-600" [title]="url">{{ url }}</span>
                              <span class="max-w-[45%] shrink-0 truncate text-[0.65rem]" [class]="checks()[url]?.state === 'error' ? 'text-red-600' : 'text-slate-400'" [title]="checks()[url]?.detail ?? ''">{{ checks()[url]?.detail }}</span>
                            </div>
                          } @empty {
                            <span class="text-slate-400">No new sources{{ row.sources_skipped ? ' (' + row.sources_skipped + ' already there)' : '' }}</span>
                          }
                          @if (row.sources_new.length && row.sources_skipped) {
                            <span class="block text-[0.65rem] text-slate-400">{{ row.sources_skipped }} already there</span>
                          }
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
              @if (failedCount()) {
                <p class="field-hint text-amber-700">
                  {{ failedCount() }} source(s) couldn't be read. They are added anyway, and flagged on the competitor page so you can fix or remove them.
                </p>
              }
            }
          </section>
        }
      </div>
      <div class="modal-footer">
        <button type="button" class="btn-secondary" (click)="open.set(false)">Cancel</button>
        <button type="button" class="btn-primary" [disabled]="!preview() || applying()" (click)="apply()">
          @if (applying()) {
            <i class="pi pi-spin pi-spinner" style="font-size: 0.65rem"></i>
          }
          Apply
        </button>
      </div>
    </app-modal>
  `,
})
export class AiImportComponent {
  readonly open = model(false);
  readonly orgId = input.required<string>();
  /** Fills the profile's required name and company when the assistant left them out. */
  readonly orgName = input('');
  readonly company = input('');
  readonly part = model<ImportPart>('competitors');
  readonly applied = output<ImportResult>();

  private readonly orgApi = inject(OrgApi);
  private readonly competitorApi = inject(CompetitorApi);
  private readonly toast = inject(ToastService);

  protected readonly parts = PARTS;
  protected readonly assistants = ASSISTANTS;
  protected readonly prompt = signal('');
  protected readonly copied = signal(false);
  protected readonly answer = signal('');
  protected readonly previewing = signal(false);
  protected readonly applying = signal(false);
  protected readonly preview = signal<ImportResult | null>(null);
  protected readonly errors = signal<{ path: string; message: string }[]>([]);
  protected readonly checks = signal<Partial<Record<string, SourceCheck>>>({});
  private parsed: ParsedAnswer | null = null;

  /** Parse problems are shown as you type, pointing at the line. */
  protected readonly parseError = computed(() => {
    const text = this.answer().trim();
    if (!text) return null;
    const result = parseAnswer(text);
    return 'error' in result ? result.error : null;
  });
  protected readonly canPreview = computed(() => !!this.answer().trim() && !this.parseError() && !this.previewing());
  protected readonly failedCount = computed(() => Object.values(this.checks()).filter((c) => c?.state === 'error').length);
  protected readonly summary = computed(() => {
    const p = this.preview();
    if (!p) return '';
    const bits = [];
    if (p.competitors_created) bits.push(`${p.competitors_created} new competitor${p.competitors_created === 1 ? '' : 's'}`);
    if (p.competitors_updated) bits.push(`${p.competitors_updated} updated`);
    if (p.sources_created) bits.push(`${p.sources_created} source${p.sources_created === 1 ? '' : 's'} to add`);
    if (p.sources_skipped) bits.push(`${p.sources_skipped} already there`);
    if (p.profile_updated) bits.push('the company profile is replaced (the workspace name stays)');
    return bits.length ? bits.join(' · ') + '.' : 'Nothing to add.';
  });

  constructor() {
    // A fresh prompt whenever the dialog opens or the choice changes.
    effect(() => {
      const isOpen = this.open();
      const part = this.part();
      const orgId = this.orgId();
      if (!isOpen) return;
      untracked(() => this.loadPrompt(orgId, part));
    });
  }

  /** Put text in the answer box (e.g. a watch-list file chosen elsewhere) and preview it. */
  loadAnswer(text: string): void {
    this.answer.set(text);
    this.preview.set(null);
    this.errors.set([]);
    if (!('error' in parseAnswer(text))) this.runPreview();
  }

  private loadPrompt(orgId: string, part: ImportPart): void {
    this.prompt.set('');
    this.copied.set(false);
    this.orgApi.importPrompt(orgId, part).subscribe({
      next: (r) => this.prompt.set(r.prompt),
      error: (err) => this.prompt.set(`Could not load the prompt: ${apiErrorMessage(err)}`),
    });
  }

  protected async copyPrompt(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.prompt());
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2500);
    } catch {
      this.toast.error('Select the prompt and copy it by hand.', { title: 'The browser blocked copying' });
    }
  }

  protected runPreview(): void {
    const result = parseAnswer(this.answer());
    if ('error' in result) return;
    const org = result.payload.organization;
    if (org) {
      org['name'] ||= this.orgName();
      org['company'] ||= this.company() || this.orgName();
    }
    this.parsed = result;
    this.previewing.set(true);
    this.errors.set([]);
    this.preview.set(null);
    this.orgApi.importWatchlist(this.orgId(), result.payload, true).subscribe({
      next: (r) => {
        this.previewing.set(false);
        this.preview.set(r);
        this.testSources(r);
      },
      error: (err) => {
        this.previewing.set(false);
        this.errors.set(fieldErrors(err, result.payload));
      },
    });
  }

  /** Test-read each new source, a few at a time, so bad links show before they are saved. */
  private testSources(r: ImportResult): void {
    const kinds = new Map<string, { kind: SourceKind; include_pattern: string | null }>();
    for (const c of this.parsed?.payload.competitors ?? []) {
      for (const s of c.sources ?? []) if (s.url) kinds.set(s.url, { kind: s.kind ?? 'auto', include_pattern: s.include_pattern ?? null });
    }
    const urls = r.plan.flatMap((row) => row.sources_new);
    this.checks.set(Object.fromEntries(urls.map((u) => [u, { state: 'untested', detail: 'waiting' } as SourceCheck])));
    let next = 0;
    const lane = (): void => {
      const url = urls[next++];
      if (url === undefined || !this.open()) return;
      this.setCheck(url, { state: 'testing', detail: 'testing…' });
      const def = kinds.get(url) ?? { kind: 'auto' as SourceKind, include_pattern: null };
      this.competitorApi.testSource({ url, kind: def.kind, include_pattern: def.include_pattern }).subscribe({
        next: (t) => {
          this.setCheck(url, t.ok ? { state: 'ok', detail: `${t.count} item${t.count === 1 ? '' : 's'}` } : { state: 'error', detail: t.error ?? 'no items' });
          lane();
        },
        error: (err) => {
          this.setCheck(url, { state: 'error', detail: apiErrorMessage(err) });
          lane();
        },
      });
    };
    for (let i = 0; i < TEST_LANES; i++) lane();
  }

  private setCheck(url: string, check: SourceCheck): void {
    this.checks.update((all) => ({ ...all, [url]: check }));
  }

  protected apply(): void {
    if (!this.parsed) return;
    this.applying.set(true);
    this.orgApi.importWatchlist(this.orgId(), this.parsed.payload, false).subscribe({
      next: (r) => {
        this.applying.set(false);
        this.toast.success(this.summary(), { title: 'Added' });
        this.applied.emit(r);
        this.reset();
        this.open.set(false);
      },
      error: (err) => {
        this.applying.set(false);
        this.toast.error(apiErrorMessage(err), { title: 'Could not apply' });
      },
    });
  }

  private reset(): void {
    this.answer.set('');
    this.preview.set(null);
    this.errors.set([]);
    this.checks.set({});
    this.parsed = null;
  }
}

/** The JSON object inside an assistant's answer: code fences and any prose around it are dropped. */
export function parseAnswer(text: string): ParsedAnswer | { error: string } {
  let body = text.trim();
  const fence = body.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) body = fence[1].trim();
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start === -1 || end <= start) return { error: 'No JSON object found. The answer should start with { and end with }.' };
  body = body.slice(start, end + 1);
  try {
    const value = JSON.parse(body);
    if (!value || typeof value !== 'object' || Array.isArray(value)) return { error: 'Expected one JSON object.' };
    if (!('competitors' in value) && !('organization' in value)) return { error: 'The object has neither "competitors" nor "organization".' };
    return { payload: value };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    const pos = Number(message.match(/position (\d+)/)?.[1] ?? NaN);
    const line = message.match(/line (\d+)/)?.[1] ?? (Number.isFinite(pos) ? String(body.slice(0, pos).split('\n').length) : null);
    return { error: `Not valid JSON${line ? ` (line ${line})` : ''}: ${message.replace(/^JSON\.parse: /, '')}` };
  }
}

/** FastAPI validation errors as "competitors[2].sources[0].url: …", naming the competitor when possible. */
function fieldErrors(err: unknown, payload: ParsedAnswer['payload']): { path: string; message: string }[] {
  const detail = err instanceof HttpErrorResponse ? err.error?.detail : null;
  if (!Array.isArray(detail)) return [{ path: 'answer', message: apiErrorMessage(err) }];
  return detail.map((d: { loc?: (string | number)[]; msg?: string }) => {
    const loc = (d.loc ?? []).filter((p) => p !== 'body');
    const path = loc.reduce<string>((acc, p) => (typeof p === 'number' ? `${acc}[${p}]` : acc ? `${acc}.${p}` : String(p)), '');
    const idx = loc[0] === 'competitors' && typeof loc[1] === 'number' ? loc[1] : null;
    const name = idx !== null ? payload.competitors?.[idx]?.name : null;
    return { path: name ? `${path} (${name})` : path, message: d.msg ?? 'invalid' };
  });
}
