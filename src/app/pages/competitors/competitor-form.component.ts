import { ChangeDetectionStrategy, Component, effect, inject, input, model, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { PRIORITIES, SEGMENTS } from '../../content/labels';
import { Competitor, CompetitorInput } from '../../models/api.models';
import { CompetitorApi, apiErrorMessage } from '../../services/api.service';
import { OrgContextService } from '../../services/org-context.service';
import { ToastService } from '../../services/toast.service';
import { ModalComponent } from '../../components/modal.component';
import { SelectComponent } from '../../components/select.component';

/** Add or edit a competitor's profile (sources are managed on the competitor page). */
@Component({
  selector: 'app-competitor-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, ModalComponent, SelectComponent],
  template: `
    <app-modal [(open)]="open" [title]="competitor() ? 'Edit ' + competitor()!.name : 'Add a competitor'" icon="pi-user-plus" size="lg"
      subtitle="Description and watch notes are given to the AI analyst, so be specific about what matters.">
      <form (ngSubmit)="save()">
        <div class="modal-body">
          <div class="grid gap-4 md:grid-cols-2">
            <div>
              <label class="field-label" for="cName">Name</label>
              <input id="cName" class="form-input" name="name" required [(ngModel)]="draft.name" placeholder="e.g. Mutinex" />
            </div>
            <div>
              <label class="field-label" for="cWeb">Website</label>
              <input id="cWeb" class="form-input" name="website" [(ngModel)]="draft.website" placeholder="https://…" />
            </div>
            <div>
              <label class="field-label" for="cSeg">Segment</label>
              <app-select inputId="cSeg" [options]="segments" [value]="draft.segment" (valueChange)="draft.segment = $event ?? 'Other'" />
            </div>
            <div>
              <label class="field-label" for="cPrio">Priority</label>
              <app-select inputId="cPrio" [options]="priorities" [value]="'' + draft.priority" (valueChange)="draft.priority = $any(+($event ?? 2))" />
            </div>
          </div>
          <div>
            <label class="field-label" for="cDesc">Products & positioning</label>
            <textarea id="cDesc" class="form-input min-h-16" name="description" [(ngModel)]="draft.description" placeholder="e.g. GrowthOS, DataOS, Data MAITE"></textarea>
          </div>
          <div>
            <label class="field-label" for="cWatch">What to watch for</label>
            <textarea id="cWatch" class="form-input min-h-16" name="watch" [(ngModel)]="draft.watch_notes" placeholder="e.g. Self-serve speed claims, agentic onboarding, bidding integration"></textarea>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn-secondary" (click)="open.set(false)">Cancel</button>
          <button type="submit" class="btn-primary" [disabled]="!draft.name.trim() || busy()">
            @if (busy()) {
              <i class="pi pi-spin pi-spinner" style="font-size: 0.7rem"></i>
            }
            {{ competitor() ? 'Save' : 'Add competitor' }}
          </button>
        </div>
      </form>
    </app-modal>
  `,
})
export class CompetitorFormComponent {
  readonly open = model(false);
  readonly competitor = input<Competitor | null>(null);
  readonly saved = output<Competitor>();

  private readonly api = inject(CompetitorApi);
  private readonly ctx = inject(OrgContextService);
  private readonly toast = inject(ToastService);

  protected readonly segments = SEGMENTS.map((s) => ({ value: s, label: s }));
  protected readonly priorities = Object.entries(PRIORITIES).map(([value, p]) => ({ value, label: p.label, hint: p.hint }));
  protected readonly busy = signal(false);
  protected draft: CompetitorInput = this.blank();

  constructor() {
    effect(() => {
      if (!this.open()) return;
      const c = untracked(() => this.competitor());
      this.draft = c
        ? { name: c.name, segment: c.segment, website: c.website, description: c.description, watch_notes: c.watch_notes, priority: c.priority, is_active: c.is_active }
        : this.blank();
    });
  }

  private blank(): CompetitorInput {
    return { name: '', segment: SEGMENTS[0], website: '', description: '', watch_notes: '', priority: 2, is_active: true };
  }

  protected save(): void {
    const body = { ...this.draft, name: this.draft.name.trim(), website: this.draft.website?.trim() || null };
    const c = this.competitor();
    const org = this.ctx.selected();
    if (!c && !org) return;
    this.busy.set(true);
    (c ? this.api.update(c.id, body) : this.api.create(org!.id, body)).subscribe({
      next: (saved) => {
        this.busy.set(false);
        this.open.set(false);
        this.toast.success(c ? 'Competitor saved.' : `${saved.name} added. Now give it a source to read.`);
        this.saved.emit(saved);
      },
      error: (err) => {
        this.busy.set(false);
        this.toast.error(apiErrorMessage(err), { title: 'Could not save' });
      },
    });
  }
}
