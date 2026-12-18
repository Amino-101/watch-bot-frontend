import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, effect, inject, input, model, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { SOURCE_KINDS } from '../../content/labels';
import { utc } from '../../ui/format';
import { Source, SourceInput, SourceKind, SourceTestResult } from '../../models/api.models';
import { CompetitorApi, apiErrorMessage } from '../../services/api.service';
import { ToastService } from '../../services/toast.service';
import { ModalComponent } from '../../components/modal.component';
import { SelectComponent } from '../../components/select.component';

/** Add or edit a source, with a live "Test" that reads it without saving. */
@Component({
  selector: 'app-source-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, FormsModule, ModalComponent, SelectComponent],
  template: `
    <app-modal [(open)]="open" [title]="source() ? 'Edit source' : 'Add a source'" icon="pi-link" size="lg"
      subtitle="A blog, newsroom, feed or GitHub repo. Test it before saving to see exactly what WatchBot will pick up.">
      <form (ngSubmit)="save()">
        <div class="modal-body">
          <div class="grid gap-4 md:grid-cols-3">
            <div class="md:col-span-2">
              <label class="field-label" for="sUrl">URL</label>
              <input id="sUrl" class="form-input" name="url" required [(ngModel)]="draft.url" (ngModelChange)="result.set(null)" placeholder="https://competitor.com/blog" />
            </div>
            <div>
              <label class="field-label" for="sLabel">Label</label>
              <input id="sLabel" class="form-input" name="label" [(ngModel)]="draft.label" placeholder="Blog" />
            </div>
            <div>
              <label class="field-label" for="sKind">How to read it</label>
              <app-select inputId="sKind" [options]="kinds" [value]="draft.kind" (valueChange)="draft.kind = $any($event) ?? 'auto'; result.set(null)" />
            </div>
            <div class="md:col-span-2">
              <label class="field-label" for="sPat">Only links matching <span class="font-normal text-slate-400">(optional)</span></label>
              <input id="sPat" class="form-input font-mono" name="pattern" [(ngModel)]="draft.include_pattern" (ngModelChange)="result.set(null)" placeholder="/articles/   or   blog|newsroom" />
            </div>
          </div>
          <p class="field-hint -mt-2">{{ kindHint() }} The pattern is plain text or a regular expression.</p>

          @if (result(); as r) {
            @if (r.ok) {
              <div class="rounded-lg bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800">
                <i class="pi pi-check-circle mr-1" style="font-size: 0.7rem"></i>
                Read as <strong>{{ kindLabel(r.kind) }}</strong> from <span class="font-mono text-[0.7rem]">{{ r.resolved_url }}</span>:
                {{ r.count }} item(s), {{ r.dated }} with a date.
              </div>
              <ul class="max-h-56 divide-y divide-slate-50 overflow-y-auto rounded-lg bg-slate-50/60">
                @for (i of r.items; track i.url) {
                  <li class="flex items-baseline gap-3 px-3 py-1.5 text-xs">
                    <span class="w-20 shrink-0 text-[0.65rem] text-slate-400 tabular-nums">{{ i.published_at ? (date(i.published_at) | date: 'd MMM y') : 'no date' }}</span>
                    <a [href]="i.url" target="_blank" rel="noopener" class="min-w-0 truncate text-slate-700 hover:text-blue-700 hover:underline">{{ i.title }}</a>
                  </li>
                }
              </ul>
            } @else {
              <p class="rounded-lg bg-red-50 px-3 py-2.5 text-xs break-words text-red-700"><i class="pi pi-exclamation-circle mr-1" style="font-size: 0.7rem"></i>{{ r.error }}</p>
            }
          }
        </div>
        <div class="modal-footer">
          <button type="button" class="btn-secondary mr-auto" [disabled]="!validUrl() || testing()" (click)="test()">
            <i class="pi" [class]="testing() ? 'pi-spin pi-spinner' : 'pi-play'" style="font-size: 0.6rem"></i> Test
          </button>
          <button type="button" class="btn-secondary" (click)="open.set(false)">Cancel</button>
          <button type="submit" class="btn-primary" [disabled]="!validUrl() || busy()">{{ source() ? 'Save' : 'Add source' }}</button>
        </div>
      </form>
    </app-modal>
  `,
})
export class SourceFormComponent {
  readonly open = model(false);
  readonly competitorId = input.required<string>();
  readonly source = input<Source | null>(null);
  readonly saved = output<void>();

  private readonly api = inject(CompetitorApi);
  private readonly toast = inject(ToastService);

  protected readonly kinds = Object.entries(SOURCE_KINDS).map(([value, k]) => ({ value, label: k.label }));
  protected readonly busy = signal(false);
  protected readonly testing = signal(false);
  protected readonly result = signal<SourceTestResult | null>(null);
  protected readonly date = utc;
  protected draft: SourceInput = { label: '', url: '', kind: 'auto', include_pattern: '' };

  constructor() {
    effect(() => {
      if (!this.open()) return;
      const s = untracked(() => this.source());
      this.draft = s ? { label: s.label, url: s.url, kind: s.kind, include_pattern: s.include_pattern ?? '' } : { label: '', url: '', kind: 'auto', include_pattern: '' };
      this.result.set(null);
    });
  }

  protected validUrl(): boolean {
    return /^https?:\/\/\S+\.\S+/.test(this.draft.url.trim());
  }

  protected kindHint(): string {
    return SOURCE_KINDS[this.draft.kind]?.hint ?? '';
  }

  protected kindLabel(kind: SourceKind | null): string {
    return kind ? (SOURCE_KINDS[kind]?.label ?? kind) : '';
  }

  private body(): SourceInput {
    const url = this.draft.url.trim();
    let label = this.draft.label.trim();
    if (!label) {
      try {
        label = new URL(url).pathname.replace(/\/$/, '').split('/').pop() || 'Website';
        label = label.charAt(0).toUpperCase() + label.slice(1);
      } catch {
        label = 'Website';
      }
    }
    return { label, url, kind: this.draft.kind, include_pattern: this.draft.include_pattern?.trim() || null };
  }

  protected test(): void {
    this.testing.set(true);
    const { url, kind, include_pattern } = this.body();
    this.api.testSource({ url, kind, include_pattern }).subscribe({
      next: (r) => {
        this.testing.set(false);
        this.result.set(r);
      },
      error: (err) => {
        this.testing.set(false);
        this.result.set({ ok: false, kind: null, resolved_url: null, count: 0, dated: 0, items: [], error: apiErrorMessage(err) });
      },
    });
  }

  protected save(): void {
    const s = this.source();
    this.busy.set(true);
    const req = s ? this.api.updateSource(s.id, this.body()) : this.api.addSource(this.competitorId(), this.body());
    req.subscribe({
      next: () => {
        this.busy.set(false);
        this.open.set(false);
        this.toast.success(s ? 'Source saved.' : 'Source added. It is read at the next analysis.');
        this.saved.emit();
      },
      error: (err) => {
        this.busy.set(false);
        this.toast.error(apiErrorMessage(err), { title: 'Could not save the source' });
      },
    });
  }
}
