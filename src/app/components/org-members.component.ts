import { ChangeDetectionStrategy, Component, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { Member, OrgRole } from '../models/api.models';
import { OrgApi, apiErrorMessage } from '../services/api.service';
import { AuthService } from '../services/auth.service';
import { ConfirmService } from '../services/confirm.service';
import { ToastService } from '../services/toast.service';
import { SelectComponent, SelectOption } from './select.component';

/** Who can open an organization. Owners (and admins) add people by email and set their role. */
@Component({
  selector: 'app-org-members',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, SelectComponent],
  template: `
    <section class="card">
      <div class="card-header">
        <div>
          <p class="card-title"><i class="pi pi-users text-slate-400" style="font-size: 0.8rem"></i> People</p>
          <p class="text-[0.7rem] text-slate-500">
            Members work on this organization (competitors, analyses, briefs), as their role allows. Owners also manage people.
            @if (!canManage()) {
              Only an owner or an admin can change this list.
            }
          </p>
        </div>
      </div>

      <ul class="divide-y divide-slate-100 px-5 pb-2">
        @for (m of members(); track m.user_id) {
          <li class="flex flex-wrap items-center gap-3 py-2.5">
            <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[0.65rem] font-bold text-slate-600">{{ initials(m) }}</span>
            <div class="min-w-0 flex-1">
              <p class="truncate text-xs font-semibold text-slate-800">
                {{ m.full_name }}
                @if (m.user_id === auth.user()?.id) {
                  <span class="chip-neutral ml-1">you</span>
                }
              </p>
              <p class="truncate text-[0.7rem] text-slate-500">{{ m.email }}</p>
            </div>
            @if (canManage()) {
              <div class="w-32">
                <app-select [options]="roleOptions" [value]="m.role" (valueChange)="setRole(m, $event)" />
              </div>
              <button type="button" class="btn-icon-danger" [attr.aria-label]="'Remove ' + m.full_name" title="Remove" (click)="remove(m)">
                <i class="pi pi-times" style="font-size: 0.7rem"></i>
              </button>
            } @else {
              <span [class]="m.role === 'owner' ? 'chip-blue' : 'chip-neutral'">{{ m.role === 'owner' ? 'Owner' : 'Member' }}</span>
            }
          </li>
        } @empty {
          <li class="py-4 text-center text-xs text-slate-400">
            @if (loading()) {
              <i class="pi pi-spin pi-spinner" style="font-size: 0.85rem"></i>
            } @else {
              Nobody yet.
            }
          </li>
        }
      </ul>

      @if (canManage()) {
        <form class="flex flex-wrap items-end gap-2 border-t border-slate-100 px-5 py-4" (ngSubmit)="add()">
          <div class="min-w-56 flex-1">
            <label class="field-label" for="memberEmail">Add someone by email</label>
            <input id="memberEmail" class="form-input" type="email" name="email" placeholder="name@company.com" [(ngModel)]="email" />
          </div>
          <div class="w-32">
            <app-select [options]="roleOptions" [value]="newRole()" (valueChange)="newRole.set($any($event) ?? 'member')" />
          </div>
          <button type="submit" class="btn-secondary" [disabled]="busy() || !email().trim()">Add</button>
          <p class="field-hint w-full">They need a WatchBot account first; an admin creates it under Settings → Users.</p>
        </form>
      }
    </section>
  `,
})
export class OrgMembersComponent {
  readonly orgId = input.required<string>();
  readonly canManage = input(false);

  private readonly api = inject(OrgApi);
  protected readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly roleOptions: SelectOption[] = [
    { value: 'member', label: 'Member' },
    { value: 'owner', label: 'Owner' },
  ];
  protected readonly members = signal<Member[]>([]);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly newRole = signal<OrgRole>('member');
  protected readonly email = signal('');

  constructor() {
    effect(() => {
      const id = this.orgId();
      untracked(() => this.load(id));
    });
  }

  private load(id: string): void {
    this.loading.set(true);
    this.api.members(id).subscribe({
      next: (list) => {
        this.members.set(list.sort((a, b) => (a.role === b.role ? a.full_name.localeCompare(b.full_name) : a.role === 'owner' ? -1 : 1)));
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.toast.error(apiErrorMessage(err), { title: 'Could not load people' });
      },
    });
  }

  protected initials(m: Member): string {
    return (m.full_name || m.email)
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('');
  }

  protected add(): void {
    const email = this.email().trim();
    this.busy.set(true);
    this.api.addMember(this.orgId(), { email, role: this.newRole() }).subscribe({
      next: () => {
        this.busy.set(false);
        this.email.set('');
        this.toast.success(`${email} can now open this organization.`);
        this.load(this.orgId());
      },
      error: (err) => {
        this.busy.set(false);
        this.toast.error(apiErrorMessage(err), { title: 'Could not add' });
      },
    });
  }

  protected setRole(m: Member, role: string | null): void {
    if (!role || role === m.role) return;
    this.api.updateMember(this.orgId(), m.user_id, role as OrgRole).subscribe({
      next: () => this.load(this.orgId()),
      error: (err) => {
        this.toast.error(apiErrorMessage(err), { title: 'Could not change the role' });
        this.load(this.orgId());
      },
    });
  }

  protected async remove(m: Member): Promise<void> {
    const self = m.user_id === this.auth.user()?.id;
    const ok = await this.confirm.ask({
      title: self ? 'Leave this organization?' : `Remove ${m.full_name}?`,
      message: self ? 'You will no longer see it, unless you are an admin.' : `${m.email} will no longer be able to open this organization.`,
      confirmLabel: self ? 'Leave' : 'Remove',
    });
    if (!ok) return;
    this.api.removeMember(this.orgId(), m.user_id).subscribe({
      next: () => this.load(this.orgId()),
      error: (err) => this.toast.error(apiErrorMessage(err), { title: 'Could not remove' }),
    });
  }
}
