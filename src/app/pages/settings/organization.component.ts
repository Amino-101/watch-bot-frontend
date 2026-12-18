import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked, viewChildren } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AiImportComponent } from '../../components/ai-import.component';
import { ChipInputComponent } from '../../components/chip-input.component';
import { InfoTipComponent } from '../../components/info-tip.component';
import { SegmentOption, SegmentedComponent } from '../../components/segmented.component';
import { OrganizationInput, PlaybookEntry, Schedule } from '../../models/api.models';
import { OrgApi, apiErrorMessage } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { CatalogService } from '../../services/catalog.service';
import { OrgContextService } from '../../services/org-context.service';
import { ToastService } from '../../services/toast.service';

const SCHEDULES: SegmentOption<Schedule>[] = [
  { value: 'off', label: 'Off' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
];
const SCHEDULE_TEXT: Record<Schedule, string> = {
  off: 'Briefs are written when someone presses Update now.',
  weekly: "Writes last week's brief every Monday morning, and marks what changed since the week before.",
  monthly: "Writes last month's brief on the 1st, and marks what changed since the month before.",
};

/** Settings → Organization: automatic updates and the company profile every brief compares against. */
@Component({
  selector: 'app-organization-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AiImportComponent, ChipInputComponent, FormsModule, InfoTipComponent, RouterLink, SegmentedComponent],
  template: `
    @if (ctx.loaded() && !ctx.selected()) {
      <div class="card px-6 py-8 text-center text-xs text-slate-500">
        No organization yet. <a routerLink="/settings/organizations" [queryParams]="{ new: 1 }" class="font-semibold text-blue-600 hover:underline">Create one</a>.
      </div>
    } @else if (ctx.selected()) {
      @let org = ctx.selected()!;
      <!-- Automatic updates -->
      <section class="card mb-5 flex flex-wrap items-center gap-x-6 gap-y-3 p-4 sm:p-5">
        <div class="min-w-0 flex-1 basis-72">
          <p class="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <i class="pi pi-clock text-slate-400" style="font-size: 0.8rem"></i> Automatic updates
          </p>
          <p class="mt-0.5 text-xs text-slate-500">{{ scheduleText[org.schedule] }}</p>
          @if (org.schedule !== 'off' && !catalog.analyst()?.configured) {
            <p class="mt-1.5 text-xs font-semibold text-amber-700">
              <i class="pi pi-pause-circle mr-1" style="font-size: 0.7rem"></i>Paused: no AI connected.
              @if (auth.can('analyst:write')) {
                <a routerLink="/settings/ai" class="text-blue-600 hover:underline">Connect it</a>
              }
            </p>
          }
        </div>
        <app-segmented ariaLabel="Automatic updates" [options]="schedules" [value]="org.schedule" (valueChange)="setSchedule($event)" />
      </section>

      <form class="card divide-y divide-slate-100" (ngSubmit)="save()">
        <div class="flex flex-wrap items-center gap-3 p-4 sm:p-5">
          <div class="min-w-0 flex-1 basis-64">
            <p class="text-sm font-semibold text-slate-800">Company profile</p>
            <p class="mt-0.5 text-xs text-slate-500">Who "we" are in every brief: the analyst compares each competitor move with this.</p>
          </div>
          @if (canEdit()) {
            <button type="button" class="btn-soft" (click)="aiOpen.set(true)"><i class="pi pi-sparkles" style="font-size: 0.65rem"></i> Fill with AI</button>
          }
        </div>

        <fieldset class="grid gap-4 p-4 sm:p-5 md:grid-cols-2" [disabled]="!canEdit()">
          <div>
            <label class="field-label" for="name">Workspace name <app-info-tip text="Just a label for this organization in WatchBot." /></label>
            <input id="name" name="name" class="form-input" [(ngModel)]="name" required />
          </div>
          <div>
            <label class="field-label" for="company">Company name <app-info-tip text="How the brief names you, as in “NORTHWIND TASKS WINS”." /></label>
            <input id="company" name="company" class="form-input" [(ngModel)]="company" required />
          </div>
          <div>
            <label class="field-label" for="website">Website</label>
            <input id="website" name="website" class="form-input" placeholder="https://…" [(ngModel)]="website" />
          </div>
          <div>
            <label class="field-label" for="market">Market <app-info-tip text="Drives the market web search (analyst reports, studies, acquisitions) and the brief's title." /></label>
            <input id="market" name="market" class="form-input" placeholder="Marketing mix modelling (MMM) software" [(ngModel)]="market" />
          </div>
          <div class="md:col-span-2">
            <label class="field-label" for="offering">What you sell <app-info-tip text="Products and how you deliver them. The analyst names your equivalent of each competitor move from this." /></label>
            <textarea id="offering" name="offering" class="form-input leading-relaxed" [(ngModel)]="offering" placeholder="Your products and how you deliver them."></textarea>
          </div>
          <div class="md:col-span-2">
            <label class="field-label" for="strengths">What makes you different <app-info-tip text="Used for the “our equivalent” lines and the GAP / WINS verdicts." /></label>
            <app-chip-input inputId="strengths" placeholder="e.g. White-box transparency (Enter after each)" [(values)]="strengths" />
          </div>
          <div>
            <label class="field-label" for="segments">Who you sell to <app-info-tip text="A competitor's customer win in these segments scores a higher threat." /></label>
            <app-chip-input inputId="segments" placeholder="e.g. CPG, Retail" [(values)]="segments" />
          </div>
          <div>
            <label class="field-label" for="themes">Themes to track <app-info-tip text="News is tagged with the themes it touches, and the snapshot follows them." /></label>
            <app-chip-input inputId="themes" placeholder="e.g. Agentic AI" [(values)]="themes" />
          </div>
          <div class="md:col-span-2">
            <label class="field-label" for="terms">Your own phrases <span class="font-normal text-slate-400">optional</span></label>
            <app-chip-input inputId="terms" placeholder="e.g. Always-ON, white-box" [(values)]="ourTerms" />
          </div>
          <div class="md:col-span-2">
            <p class="field-label">Answers your sales team uses <span class="font-normal text-slate-400">optional</span></p>
            <div class="grid gap-2">
              @for (p of playbook(); track $index; let i = $index) {
                <div class="flex items-start gap-2">
                  <div class="grid flex-1 gap-1.5 sm:grid-cols-2">
                    <input class="form-input" [name]="'claim' + i" placeholder="When they say…" [ngModel]="p.claim" (ngModelChange)="setPlay(i, 'claim', $event)" />
                    <input class="form-input" [name]="'resp' + i" placeholder="We answer…" [ngModel]="p.response" (ngModelChange)="setPlay(i, 'response', $event)" />
                  </div>
                  <button type="button" class="btn-icon-danger mt-1" aria-label="Remove answer" (click)="removePlay(i)">
                    <i class="pi pi-times" style="font-size: 0.6rem"></i>
                  </button>
                </div>
              }
              <div>
                <button type="button" class="btn-ghost -ml-3" (click)="addPlay()"><i class="pi pi-plus" style="font-size: 0.6rem"></i> Add an answer</button>
              </div>
            </div>
          </div>
        </fieldset>

        @if (canEdit()) {
          <div class="flex flex-wrap items-center justify-end gap-3 px-4 py-4 sm:px-5">
            @if (error()) {
              <span class="flex items-center gap-1.5 text-xs text-red-600" role="alert"><i class="pi pi-exclamation-circle" style="font-size: 0.7rem"></i>{{ error() }}</span>
            }
            <button class="btn-primary w-full sm:w-auto" type="submit" [disabled]="!canSave()">
              @if (saving()) {
                <i class="pi pi-spin pi-spinner" style="font-size: 0.7rem"></i>
              }
              Save profile
            </button>
          </div>
        } @else {
          <p class="px-4 py-3 text-xs text-slate-500 sm:px-5"><i class="pi pi-lock mr-1 text-slate-400" style="font-size: 0.65rem"></i>Your role can read the profile but not change it.</p>
        }
      </form>

      <app-ai-import [(open)]="aiOpen" [orgId]="org.id" [orgName]="org.name" [company]="org.company" part="profile" (applied)="reload()" />
    }
  `,
})
export class OrganizationSettingsComponent {
  private readonly api = inject(OrgApi);
  protected readonly ctx = inject(OrgContextService);
  protected readonly auth = inject(AuthService);
  protected readonly catalog = inject(CatalogService);
  private readonly toast = inject(ToastService);
  private readonly chipInputs = viewChildren(ChipInputComponent);

  protected readonly schedules = SCHEDULES;
  protected readonly scheduleText = SCHEDULE_TEXT;
  protected readonly canEdit = computed(() => this.auth.can('orgs:write'));
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly aiOpen = signal(false);

  protected readonly name = signal('');
  protected readonly company = signal('');
  protected readonly website = signal('');
  protected readonly market = signal('');
  protected readonly offering = signal('');
  protected readonly strengths = signal<string[]>([]);
  protected readonly segments = signal<string[]>([]);
  protected readonly themes = signal<string[]>([]);
  protected readonly ourTerms = signal<string[]>([]);
  protected readonly playbook = signal<PlaybookEntry[]>([]);
  private loadedId: string | null = null;
  private loadedAt: string | null = null;

  protected readonly canSave = computed(() => !!this.name().trim() && !!this.company().trim() && !this.saving());

  constructor() {
    this.catalog.load();
    effect(() => {
      const org = this.ctx.selected();
      // Refill when switching organization or after an import changed it, not on our own save.
      if (!org || (org.id === this.loadedId && org.updated_at === this.loadedAt)) return;
      this.loadedId = org.id;
      this.loadedAt = org.updated_at;
      untracked(() => {
        this.fill(org);
        this.error.set(null);
      });
    });
  }

  private fill(o: OrganizationInput): void {
    this.name.set(o.name);
    this.company.set(o.company);
    this.website.set(o.website ?? '');
    this.market.set(o.market ?? '');
    this.offering.set(o.offering ?? '');
    this.strengths.set([...o.strengths]);
    this.segments.set([...o.segments]);
    this.themes.set([...o.themes]);
    this.ourTerms.set([...o.our_terms]);
    this.playbook.set(o.playbook.map((p) => ({ ...p })));
  }

  protected setSchedule(schedule: Schedule): void {
    const org = this.ctx.selected();
    if (!org || org.schedule === schedule) return;
    if (!this.canEdit()) {
      this.toast.warning('Ask an owner or admin to change automatic updates.', { title: 'Not available' });
      return;
    }
    this.api.update(org.id, { schedule }).subscribe({
      next: (updated) => {
        this.loadedAt = updated.updated_at;
        this.ctx.replace(updated);
        this.toast.success(schedule === 'off' ? 'Briefs are now written on demand only.' : SCHEDULE_TEXT[schedule], { title: 'Automatic updates saved' });
      },
      error: (err) => this.toast.error(apiErrorMessage(err), { title: 'Could not save' }),
    });
  }

  protected setPlay(i: number, field: keyof PlaybookEntry, value: string): void {
    this.playbook.update((list) => list.map((p, j) => (j === i ? { ...p, [field]: value } : p)));
  }

  protected addPlay(): void {
    this.playbook.update((list) => [...list, { claim: '', response: '' }]);
  }

  protected removePlay(i: number): void {
    this.playbook.update((list) => list.filter((_, j) => j !== i));
  }

  protected save(): void {
    const org = this.ctx.selected();
    if (!org || !this.canSave()) return;
    this.chipInputs().forEach((c) => c.commit());
    const body: OrganizationInput = {
      name: this.name().trim(),
      company: this.company().trim(),
      website: this.website().trim() || null,
      market: this.market().trim(),
      offering: this.offering().trim(),
      strengths: this.strengths(),
      segments: this.segments(),
      themes: this.themes(),
      our_terms: this.ourTerms(),
      playbook: this.playbook().filter((p) => p.claim.trim() && p.response.trim()),
    };
    this.saving.set(true);
    this.error.set(null);
    this.api.update(org.id, body).subscribe({
      next: (updated) => {
        this.saving.set(false);
        this.loadedAt = updated.updated_at;
        this.ctx.replace(updated);
        this.toast.success('The next brief uses this profile.', { title: 'Profile saved' });
      },
      error: (err) => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(err));
      },
    });
  }

  /** After "Fill with AI": take the profile as the server now has it. */
  protected reload(): void {
    this.loadedAt = null;
    this.ctx.load();
  }
}
