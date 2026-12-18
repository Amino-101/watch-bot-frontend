import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { ModalComponent } from '../../components/modal.component';
import { Organization } from '../../models/api.models';
import { OrgApi, apiErrorMessage } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { CatalogService } from '../../services/catalog.service';
import { OrgContextService } from '../../services/org-context.service';
import { ToastService } from '../../services/toast.service';

/** Settings → Organizations: every organization you work on; create one, switch, or delete one. */
@Component({
  selector: 'app-organizations',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, ModalComponent],
  template: `
    <section class="card overflow-hidden">
      <div class="card-header flex-wrap">
        <p class="card-title"><i class="pi pi-th-large text-slate-400" style="font-size: 0.8rem"></i> Organizations</p>
        @if (auth.can('orgs:write')) {
          <button type="button" class="btn-primary" (click)="openCreate()"><i class="pi pi-plus" style="font-size: 0.65rem"></i> New organization</button>
        }
      </div>
      <div class="overflow-x-auto">
        <table class="w-full min-w-[34rem]">
          <thead>
            <tr>
              <th class="ui-th">Organization</th>
              <th class="ui-th text-right">Competitors</th>
              <th class="ui-th text-right">Briefs</th>
              <th class="ui-th">Your role</th>
              <th class="ui-th"><span class="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            @for (o of ctx.orgs(); track o.id) {
              <tr [class.bg-blue-50]="o.id === ctx.selected()?.id">
                <td class="ui-td align-middle">
                  <button type="button" class="text-left font-semibold text-slate-800 hover:text-blue-700" (click)="open(o)">{{ o.name }}</button>
                  @if (o.id === ctx.selected()?.id) {
                    <span class="chip-blue ml-1.5">open</span>
                  }
                  <p class="text-[0.7rem] text-slate-500">{{ o.company }}{{ o.market ? ' · ' + o.market : '' }}</p>
                </td>
                <td class="ui-td text-right align-middle tabular-nums">{{ o.competitors_count }}</td>
                <td class="ui-td text-right align-middle tabular-nums">{{ o.runs_count }}</td>
                <td class="ui-td align-middle text-[0.7rem] text-slate-500">{{ roleLabel(o) }}</td>
                <td class="ui-td text-right align-middle whitespace-nowrap">
                  <button type="button" class="btn-ghost" (click)="open(o)">Open</button>
                  @if (canDelete(o)) {
                    <button type="button" class="btn-icon-danger" [attr.aria-label]="'Delete ' + o.name" (click)="askDelete(o)">
                      <i class="pi pi-trash" style="font-size: 0.7rem"></i>
                    </button>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="5" class="ui-td py-10 text-center text-slate-500">No organization yet.</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>

    <!-- New organization -->
    <app-modal [(open)]="creating" title="New organization" subtitle="The company you watch the market for. Fill in the rest with AI afterwards." icon="pi-building">
      <form (ngSubmit)="create()">
        <div class="modal-body">
          <div>
            <label class="field-label" for="newCompany">Company name</label>
            <input id="newCompany" name="company" class="form-input" placeholder="Northwind Tasks" [(ngModel)]="newCompany" />
          </div>
          <div>
            <label class="field-label" for="newMarket">Market <span class="font-normal text-slate-400">optional</span></label>
            <input id="newMarket" name="market" class="form-input" placeholder="Marketing mix modelling (MMM) software" [(ngModel)]="newMarket" />
          </div>
          <label class="flex items-start gap-2 text-xs text-slate-600">
            <input type="checkbox" name="starter" class="mt-0.5" [(ngModel)]="useStarter" />
            <span>Start from the demo example (a sample profile and four competitors with their sources)</span>
          </label>
          @if (createError()) {
            <p class="text-xs text-red-600" role="alert">{{ createError() }}</p>
          }
        </div>
        <div class="modal-footer">
          <button type="button" class="btn-secondary" (click)="creating.set(false)">Cancel</button>
          <button type="submit" class="btn-primary" [disabled]="busy() || (!newCompany().trim() && !useStarter())">
            @if (busy()) {
              <i class="pi pi-spin pi-spinner" style="font-size: 0.65rem"></i>
            }
            Create
          </button>
        </div>
      </form>
    </app-modal>

    <!-- Delete: type the name to confirm -->
    <app-modal [open]="!!deleting()" (openChange)="closeDelete($event)" [title]="'Delete ' + (deleting()?.name ?? '') + '?'" icon="pi-trash" tone="red">
      <form (ngSubmit)="confirmDelete()">
        <div class="modal-body">
          <p class="text-xs leading-relaxed text-slate-600">Its competitors, sources, captured news and every brief are deleted for everyone. This can't be undone.</p>
          <div>
            <label class="field-label" for="typeName">
              Type <strong class="mx-0.5 text-slate-800">{{ deleting()?.name }}</strong> to confirm
            </label>
            <input id="typeName" name="typeName" class="form-input" autocomplete="off" [(ngModel)]="typed" />
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn-secondary" (click)="deleting.set(null)">Cancel</button>
          <button type="submit" class="btn-danger" [disabled]="typed().trim() !== deleting()?.name || busy()">Delete organization</button>
        </div>
      </form>
    </app-modal>
  `,
})
export class OrganizationsComponent {
  private readonly api = inject(OrgApi);
  protected readonly ctx = inject(OrgContextService);
  protected readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  /** ?new=1 (the sidebar's "New organization") opens the create dialog straight away. */
  protected readonly creating = signal(!!inject(ActivatedRoute).snapshot.queryParamMap.get('new'));
  protected readonly newCompany = signal('');
  protected readonly newMarket = signal('');
  protected readonly useStarter = signal(false);
  protected readonly createError = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly deleting = signal<Organization | null>(null);
  protected readonly typed = signal('');
  private readonly isAdmin = computed(() => this.auth.user()?.role === 'admin');

  protected roleLabel(o: Organization): string {
    return o.my_role === 'owner' ? 'Owner' : o.my_role === 'member' ? 'Member' : 'Admin';
  }

  protected canDelete(o: Organization): boolean {
    return this.auth.can('orgs:write') && (this.isAdmin() || o.my_role === 'owner');
  }

  protected openCreate(): void {
    this.newCompany.set('');
    this.newMarket.set('');
    this.useStarter.set(false);
    this.createError.set(null);
    this.creating.set(true);
  }

  protected open(o: Organization): void {
    this.ctx.select(o.id);
    this.router.navigateByUrl('/settings/organization');
  }

  protected create(): void {
    this.busy.set(true);
    this.createError.set(null);
    const company = this.newCompany().trim();
    const finish = (org: Organization, note: string) => {
      this.busy.set(false);
      this.creating.set(false);
      this.ctx.add(org);
      this.ctx.load();
      this.catalog.reloadCompetitors();
      this.toast.success(note, { title: `${org.name} created` });
      this.router.navigateByUrl('/settings/organization');
    };
    const fail = (err: unknown) => {
      this.busy.set(false);
      this.createError.set(apiErrorMessage(err));
    };
    if (this.useStarter()) {
      this.api.starter().subscribe({
        next: (s) => {
          const body = { ...s.organization, ...(company ? { name: company } : {}) };
          this.api.create(body).subscribe({
            next: (org) =>
              this.api.importWatchlist(org.id, { competitors: s.competitors }).subscribe({
                next: () => finish(org, 'The example profile and competitors are in. Next: Update now on the Brief page.'),
                error: (err) => {
                  finish(org, 'Created, but the example competitors could not be added.');
                  this.toast.error(apiErrorMessage(err));
                },
              }),
            error: fail,
          });
        },
        error: fail,
      });
      return;
    }
    const empty = { website: null, offering: '', strengths: [], segments: [], themes: [], our_terms: [], playbook: [] };
    this.api.create({ ...empty, name: company, company, market: this.newMarket().trim() }).subscribe({
      next: (org) => finish(org, 'Use "Fill with AI" to write the profile, then add competitors.'),
      error: fail,
    });
  }

  protected askDelete(o: Organization): void {
    this.typed.set('');
    this.deleting.set(o);
  }

  protected closeDelete(open: boolean): void {
    if (!open) this.deleting.set(null);
  }

  protected confirmDelete(): void {
    const org = this.deleting();
    if (!org || this.typed().trim() !== org.name) return;
    this.busy.set(true);
    this.api.remove(org.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.deleting.set(null);
        this.ctx.removed(org.id);
        this.ctx.load();
        this.catalog.reloadCompetitors();
        this.toast.success(`${org.name} was deleted.`);
      },
      error: (err) => {
        this.busy.set(false);
        this.toast.error(apiErrorMessage(err), { title: 'Could not delete' });
      },
    });
  }
}
