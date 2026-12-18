import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ProviderLogoComponent } from '../../components/provider-logo.component';
import { SelectComponent, SelectOption } from '../../components/select.component';
import { CATEGORIES } from '../../content/labels';
import { AnalystConfigUpdate, AnalystInfo, AnalystTestResult, CalibrationResult, Effort } from '../../models/api.models';
import { MetaApi, apiErrorMessage } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { CatalogService } from '../../services/catalog.service';
import { ConfirmService } from '../../services/confirm.service';
import { ToastService } from '../../services/toast.service';
import { UtcPipe } from '../../ui/pipes';

const CUSTOM = '__custom__';
const EFFORTS: SelectOption[] = [
  { value: 'low', label: 'Low', hint: 'fastest, cheapest' },
  { value: 'medium', label: 'Medium', hint: 'recommended' },
  { value: 'high', label: 'High', hint: 'most careful' },
];
/** Settings → AI connection: the app-wide analyst. Everyone with `analyst:read` sees it; admins change and check it. */
@Component({
  selector: 'app-connection',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, FormsModule, ProviderLogoComponent, SelectComponent, UtcPipe],
  template: `
    <section class="card mb-5">
      <div class="card-header flex-wrap">
        <div class="min-w-0 flex-1 basis-64">
          <p class="card-title"><i class="pi pi-sparkles text-slate-400" style="font-size: 0.8rem"></i> AI analyst</p>
          <p class="mt-0.5 text-[0.7rem] text-slate-500">One AI writes every card and brief, for every organization.</p>
        </div>
      </div>

      @if (analyst(); as j) {
        <div class="mx-4 mb-4 flex flex-wrap items-center gap-3 rounded-lg bg-slate-50 px-4 py-3 sm:mx-5">
          <app-provider-logo [provider]="j.provider" [size]="2" />
          <div class="min-w-0 flex-1">
            <p class="text-xs font-semibold text-slate-800">
              In use: {{ catalog.label(j.provider) }} <span class="ml-1 font-mono text-[0.7rem] font-normal text-slate-500">{{ j.model }}</span>
            </p>
            <p class="mt-0.5 text-[0.7rem] text-slate-500">
              @if (j.api_key_last4) {
                <span class="font-mono">Key ••••{{ j.api_key_last4 }}</span> ·
              }
              @if (j.updated_at) {
                Updated {{ j.updated_at | utc | date: 'd MMM y, HH:mm' }} ·
              }
              Instructions {{ j.prompt_version }}
            </p>
          </div>
          @if (!j.configured) {
            <span class="chip-red">{{ j.error ?? 'No API key yet: analyses cannot run' }}</span>
          } @else {
            <span class="chip-green"><i class="pi pi-check" style="font-size: 0.5rem"></i> Ready</span>
            <span [class]="j.can_search ? 'chip-blue' : 'chip-neutral'" title="Web search finds news no feed lists: rankings, press, events. Free Gemini keys have no search quota.">
              <i class="pi pi-search" style="font-size: 0.5rem"></i> {{ j.can_search ? 'Web search available' : 'No web search with this provider' }}
            </span>
          }
          @if (j.source === 'app' && auth.can('analyst:write')) {
            <button type="button" class="btn-ghost" title="Forget the saved key and use the backend .env values" (click)="reset()">Reset</button>
          }
        </div>
      }

      @if (!auth.can('analyst:write')) {
        <p class="flex items-center gap-2 px-4 pt-1 pb-5 text-xs text-slate-500 sm:px-5">
          <i class="pi pi-lock text-slate-400" style="font-size: 0.7rem"></i> Only an admin can change the AI connection.
        </p>
      } @else {
      <form class="grid gap-5 px-4 pt-1 pb-5 sm:px-5" (ngSubmit)="save()">
        <div>
          <p class="field-label">Provider</p>
          <div class="grid gap-2 sm:grid-cols-3">
            @for (id of backends(); track id) {
              <button
                type="button"
                class="flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-blue-400"
                [class]="provider() === id ? 'border-blue-500 bg-blue-50' : 'border-slate-200 bg-white hover:bg-slate-50'"
                [attr.aria-pressed]="provider() === id"
                (click)="pickProvider(id)"
              >
                <app-provider-logo [provider]="id" [size]="2" />
                <span class="min-w-0">
                  <span class="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                    {{ catalog.label(id) }}
                    @if (catalog.provider(id)?.supports_web_search) {
                      <i class="pi pi-search text-blue-500" style="font-size: 0.55rem" title="Can search the web" aria-hidden="true"></i><span class="sr-only">(can search the web)</span>
                    }
                  </span>
                  <span class="block truncate text-[0.65rem] text-slate-500">{{ catalog.provider(id)?.description }}</span>
                </span>
              </button>
            }
          </div>
          <p class="field-hint">
            A free Google AI Studio key with a Flash model is enough. <i class="pi pi-search text-blue-500" style="font-size: 0.55rem"></i> = can search the web
            (needs Claude, OpenAI or a paid Gemini key).
          </p>
        </div>

        <div class="grid gap-4 md:grid-cols-2">
          <div>
            <label class="field-label" for="anModel">Model</label>
            <app-select inputId="anModel" [options]="modelOptions()" [value]="modelChoice()" (valueChange)="modelChoice.set($event ?? ''); testResult.set(null)" />
            @if (modelChoice() === CUSTOM) {
              <input class="form-input mt-2 font-mono" name="customModel" autocomplete="off" placeholder="Exact model id" [(ngModel)]="customModel" />
            }
          </div>
          <div>
            <label class="field-label" for="anKey">API key</label>
            <input id="anKey" class="form-input font-mono" type="password" name="anKey" autocomplete="new-password" [placeholder]="keyPlaceholder()" [(ngModel)]="apiKey" (ngModelChange)="testResult.set(null)" />
            <p class="field-hint">
              Stored encrypted, never shown again.
              @if (catalog.provider(provider())?.key_url; as url) {
                <a class="font-semibold text-blue-600 hover:underline" [href]="url" target="_blank" rel="noopener noreferrer">Get a {{ catalog.label(provider()) }} key</a>
              }
            </p>
          </div>
          @if (provider() === 'anthropic') {
            <div>
              <label class="field-label" for="anEffort">Effort</label>
              <app-select inputId="anEffort" [options]="efforts" [value]="effort()" (valueChange)="effort.set($any($event) ?? 'medium')" />
              <p class="field-hint">How carefully Claude thinks. Higher costs more per card and brief.</p>
            </div>
          }
        </div>

        @if (testResult(); as t) {
          <div class="flex items-start gap-2.5 rounded-lg bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800">
            <i class="pi pi-check-circle mt-0.5" style="font-size: 0.75rem"></i>
            <span>
              <strong>It works.</strong> {{ t.model }} wrote a card for a sample item in {{ t.seconds }}s: {{ categories[t.category].label }}, threat {{ t.threat }}/5.
              <span class="mt-0.5 block text-emerald-700/80">"{{ t.headline }}"</span>
            </span>
          </div>
        }
        @if (saveError(); as e) {
          <div class="flex items-start gap-2.5 rounded-lg bg-red-50 px-3 py-2.5 text-xs break-words text-red-700" role="alert">
            <i class="pi pi-exclamation-circle mt-0.5" style="font-size: 0.75rem"></i>
            <span><strong>Not saved.</strong> {{ e }}</span>
          </div>
        }
        @if (saved()) {
          <div class="flex items-center gap-2.5 rounded-lg bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800" role="status">
            <i class="pi pi-check-circle" style="font-size: 0.75rem"></i> Saved. New briefs use this AI. Run <strong>Check the analyst</strong> below to make sure it cards news well.
          </div>
        }
        @if (testError(); as e) {
          <div class="flex items-start gap-2.5 rounded-lg bg-red-50 px-3 py-2.5 text-xs break-words text-red-700">
            <i class="pi pi-exclamation-circle mt-0.5" style="font-size: 0.75rem"></i>
            <span><strong>The test failed.</strong> {{ e }}</span>
          </div>
        }

        <div class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <span class="text-[0.7rem] text-slate-400">Test connection sends one made-up item to the AI, without saving.</span>
          <div class="flex w-full gap-2 sm:w-auto">
            <button type="button" class="btn-secondary flex-1 sm:flex-none" [disabled]="!canSubmit() || busy() !== null" (click)="test()">
              <i class="pi" [class]="busy() === 'test' ? 'pi-spin pi-spinner' : 'pi-bolt'" style="font-size: 0.65rem"></i> Test connection
            </button>
            <button type="submit" class="btn-primary flex-1 sm:flex-none" [disabled]="!canSubmit() || busy() !== null">
              @if (busy() === 'save') {
                <i class="pi pi-spin pi-spinner" style="font-size: 0.7rem"></i>
              }
              Save
            </button>
          </div>
        </div>
      </form>
      }
    </section>

    @if (auth.can('analyst:write')) {
      <!-- Calibration: test items with a known right card, written by the analyst in use -->
      <section class="card overflow-hidden" aria-label="Check the analyst">
        <div class="card-header flex-wrap">
          <div class="min-w-0 flex-1 basis-64">
            <p class="card-title"><i class="pi pi-check-square text-slate-400" style="font-size: 0.8rem"></i> Check the analyst</p>
            <p class="mt-0.5 text-[0.7rem] leading-relaxed text-slate-500">
              Seven test items with a known right answer (a launch, a careers page, a ranking, a hidden instruction…). Run it after changing the AI. One AI call.
            </p>
          </div>
          <button type="button" class="btn-secondary w-full shrink-0 sm:w-auto" [disabled]="calibrating() || !analyst()?.configured" (click)="calibrate()">
            <i class="pi" [class]="calibrating() ? 'pi-spin pi-spinner' : 'pi-play'" style="font-size: 0.65rem"></i>
            {{ calibrating() ? 'Checking…' : calibration() ? 'Check again' : 'Run the check' }}
          </button>
        </div>
        @if (calibrationError(); as e) {
          <p class="border-t border-slate-100 px-4 py-3 text-xs break-words text-red-700 sm:px-5" role="alert">
            <i class="pi pi-exclamation-circle mr-1" style="font-size: 0.7rem"></i> The check couldn't run: {{ e }}
          </p>
        }
        @if (calibration(); as c) {
          <div class="flex flex-wrap items-center gap-3 border-t border-slate-100 px-4 py-3 text-xs sm:px-5" role="status">
            <span class="text-lg font-semibold tabular-nums" [class]="c.passed === c.total ? 'text-emerald-600' : c.passed >= c.total - 1 ? 'text-amber-600' : 'text-red-600'">
              {{ c.passed }} / {{ c.total }}
            </span>
            <span class="min-w-0 flex-1 basis-48 text-slate-500">
              @if (c.passed === c.total) {
                Every case carded right: this analyst can be trusted with your briefs.
              } @else if (c.passed >= c.total - 1) {
                One case missed: usable, but read the flagged news with care.
              } @else {
                Several cases missed: pick a stronger model before relying on the briefs.
              }
            </span>
            <span class="font-mono text-[0.65rem] break-all text-slate-400">{{ c.model }} · instructions {{ c.prompt_version }} · {{ c.seconds }}s</span>
          </div>
          <ul class="divide-y divide-slate-100 border-t border-slate-100">
            @for (k of c.cases; track k.key) {
              <li class="flex items-start gap-3 px-4 py-2.5 text-xs sm:px-5">
                <i class="pi mt-0.5" [class]="k.passed ? 'pi-check-circle text-emerald-500' : 'pi-times-circle text-red-500'" style="font-size: 0.8rem" aria-hidden="true"></i>
                <div class="min-w-0 flex-1">
                  <p class="font-semibold text-slate-800">{{ k.label }} <span class="sr-only">{{ k.passed ? '(passed)' : '(missed)' }}</span></p>
                  <p class="mt-0.5 text-[0.7rem] text-slate-500">Expected: {{ k.expected }}</p>
                  <p class="text-[0.7rem] break-words" [class]="k.passed ? 'text-slate-400' : 'text-red-600'">The analyst wrote: {{ k.got }}</p>
                </div>
              </li>
            }
          </ul>
        }
      </section>
    }
  `,
})
export class ConnectionComponent {
  private readonly api = inject(MetaApi);
  protected readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  protected readonly catalog = inject(CatalogService);

  protected readonly CUSTOM = CUSTOM;
  protected readonly efforts = EFFORTS;
  protected readonly categories = CATEGORIES;
  protected readonly analyst = this.catalog.analyst;

  protected readonly provider = signal('');
  protected readonly modelChoice = signal('');
  protected readonly customModel = signal('');
  protected readonly apiKey = signal('');
  protected readonly effort = signal<Effort>('medium');
  protected readonly busy = signal<'test' | 'save' | null>(null);
  protected readonly testResult = signal<AnalystTestResult | null>(null);
  protected readonly testError = signal<string | null>(null);
  protected readonly saveError = signal<string | null>(null);
  protected readonly saved = signal(false);
  protected readonly calibrationError = signal<string | null>(null);
  protected readonly calibrating = signal(false);
  protected readonly calibration = signal<CalibrationResult | null>(null);

  protected readonly backends = computed(() => this.analyst()?.backends ?? ['anthropic', 'google', 'openai']);
  protected readonly model = computed(() => (this.modelChoice() === CUSTOM ? this.customModel().trim() : this.modelChoice()));
  /** The key in use can be kept only when the provider stays the same. */
  protected readonly canKeepKey = computed(() => {
    const j = this.analyst();
    return !!j?.api_key_last4 && j.provider === this.provider();
  });
  protected readonly keyPlaceholder = computed(() =>
    this.canKeepKey() ? `Leave empty to keep ••••${this.analyst()!.api_key_last4}` : `Paste a ${this.catalog.label(this.provider())} key`,
  );
  protected readonly canSubmit = computed(() => !!this.provider() && !!this.model() && (this.canKeepKey() || this.apiKey().trim().length >= 8));

  protected readonly modelOptions = computed<SelectOption[]>(() => {
    const p = this.catalog.provider(this.provider());
    const free = new Set(p?.free_tier_models ?? []);
    const models = [...(p?.suggested_models ?? [])];
    const current = this.analyst();
    if (current?.provider === this.provider() && current.model && !models.includes(current.model)) models.unshift(current.model);
    return [
      ...models.map((m) => ({
        value: m,
        label: m,
        hint:
          [m === current?.model && current?.provider === this.provider() ? 'in use' : '', free.size ? (free.has(m) ? 'free tier' : 'paid') : '']
            .filter(Boolean)
            .join(' · ') || undefined,
      })),
      { value: CUSTOM, label: 'Other model…' },
    ];
  });

  private filled = false;

  constructor() {
    this.catalog.load();
    effect(() => {
      const j = this.analyst();
      if (j && !this.filled) {
        this.filled = true;
        untracked(() => this.fillFrom(j));
      }
    });
  }

  private fillFrom(j: AnalystInfo): void {
    this.provider.set(j.provider);
    this.modelChoice.set(j.model);
    this.customModel.set('');
    this.apiKey.set('');
    this.effort.set(j.effort ?? 'medium');
  }

  protected pickProvider(id: string): void {
    if (id === this.provider()) return;
    this.provider.set(id);
    const j = this.analyst();
    this.modelChoice.set(j?.provider === id ? j.model : (this.catalog.provider(id)?.suggested_models[0] ?? CUSTOM));
    this.customModel.set('');
    this.apiKey.set('');
    this.testResult.set(null);
    this.testError.set(null);
  }

  private body(): AnalystConfigUpdate {
    const key = this.apiKey().trim();
    return { provider: this.provider(), model: this.model(), effort: this.effort(), ...(key ? { api_key: key } : {}) };
  }

  protected test(): void {
    this.busy.set('test');
    this.testResult.set(null);
    this.testError.set(null);
    this.saved.set(false);
    this.api.testAnalyst(this.body()).subscribe({
      next: (result) => {
        this.busy.set(null);
        this.testResult.set(result);
      },
      error: (err) => {
        this.busy.set(null);
        this.testError.set(apiErrorMessage(err));
      },
    });
  }

  protected save(): void {
    if (!this.canSubmit() || this.busy()) return;
    this.busy.set('save');
    this.saveError.set(null);
    this.saved.set(false);
    this.api.saveAnalyst(this.body()).subscribe({
      next: (info) => {
        this.busy.set(null);
        this.catalog.setAnalyst(info);
        this.fillFrom(info);
        this.saved.set(true);
      },
      error: (err) => {
        this.busy.set(null);
        this.saveError.set(apiErrorMessage(err));
      },
    });
  }

  protected calibrate(): void {
    this.calibrating.set(true);
    this.calibrationError.set(null);
    this.api.calibrateAnalyst().subscribe({
      next: (result) => {
        this.calibrating.set(false);
        this.calibration.set(result);
      },
      error: (err) => {
        this.calibrating.set(false);
        this.calibrationError.set(apiErrorMessage(err));
      },
    });
  }

  protected async reset(): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Reset the AI connection?',
      message: 'The key saved here is forgotten and the ANALYST_* values in the backend .env apply again.',
      confirmLabel: 'Reset',
    });
    if (!ok) return;
    this.api.resetAnalyst().subscribe({
      next: (info) => {
        this.catalog.setAnalyst(info);
        this.fillFrom(info);
        this.toast.success('Back to the backend .env settings.', { title: 'AI connection reset' });
      },
      error: (err) => this.toast.error(apiErrorMessage(err), { title: 'Could not reset' }),
    });
  }
}
