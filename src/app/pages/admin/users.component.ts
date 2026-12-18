import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ROLE_DESCRIPTIONS, ROLE_LABELS } from '../../content/labels';
import { Role, User } from '../../models/api.models';
import { UserApi, apiErrorMessage } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { ConfirmService } from '../../services/confirm.service';
import { ToastService } from '../../services/toast.service';
import { ModalComponent } from '../../components/modal.component';
import { SelectComponent } from '../../components/select.component';

const ROLES: Role[] = ['admin', 'marketing', 'executive'];
const ROLE_ICONS: Record<Role, string> = { admin: 'pi-shield', marketing: 'pi-megaphone', executive: 'pi-chart-bar' };
/** What each role can do, in words, for the role guide. */
const ROLE_CAN: Record<Role, string[]> = {
  admin: ['Everything Marketing can do', 'Choose, change and check the AI connection', 'Manage users, roles and see the activity log', 'Open every organization'],
  marketing: ['Create and edit organizations and competitors', 'Run analyses and cancel them', 'See the AI connection (read-only)'],
  executive: ['Read briefs, competitors and the company profile', 'See the AI connection (read-only)'],
};

@Component({
  selector: 'app-users',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, FormsModule, ModalComponent, SelectComponent],
  template: `

    <section class="card mb-5 overflow-hidden">
      <div class="card-header flex-wrap">
        <div class="min-w-0 flex-1">
          <p class="card-title">Users <span class="chip-neutral">{{ activeCount() }} active</span></p>
          <p class="mt-0.5 text-[0.7rem] text-slate-500">Everyone who can sign in to WatchBot, and what their role lets them do.</p>
        </div>
        <button type="button" class="btn-primary whitespace-nowrap" (click)="openAdd()"><i class="pi pi-user-plus" style="font-size: 0.7rem"></i> Add user</button>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full">
          <thead class="bg-slate-50/80">
            <tr>
              <th class="ui-th">Person</th>
              <th class="ui-th w-36 sm:w-44">Role</th>
              <th class="ui-th hidden w-40 md:table-cell">Status</th>
              <th class="ui-th hidden w-36 md:table-cell">Last sign-in</th>
              <th class="ui-th w-24 text-right sm:w-28"><span class="sr-only sm:not-sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-50">
            @for (u of users(); track u.id + ':' + rev()) {
              <tr [class.opacity-60]="!u.is_active">
                <td class="ui-td align-middle">
                  <div class="flex items-center gap-2.5">
                    <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[0.65rem] font-semibold text-slate-600">{{ initials(u) }}</span>
                    <span class="min-w-0">
                      <span class="block truncate text-xs font-semibold text-slate-800">
                        {{ u.full_name }}
                        @if (u.id === meId()) {
                          <span class="chip-blue ml-1">You</span>
                        }
                      </span>
                      <span class="block truncate text-[0.7rem] text-slate-500">{{ u.email }}</span>
                      <!-- Status and last sign-in have their own columns from md up. -->
                      <span class="mt-1 flex flex-wrap items-center gap-1.5 text-[0.65rem] text-slate-400 md:hidden">
                        @if (!u.is_active) {
                          <span class="chip-neutral">Deactivated</span>
                        } @else if (u.locked) {
                          <span class="chip-red" title="Too many wrong passwords; unlocks by itself after 15 minutes"><i class="pi pi-lock" style="font-size: 0.5rem"></i> Locked</span>
                        } @else if (u.must_change_password) {
                          <span class="chip-amber" title="Has a temporary password and must choose their own at sign-in">Invited</span>
                        } @else {
                          <span class="chip-green">Active</span>
                        }
                        <span>{{ u.last_login_at ? 'Signed in ' + (u.last_login_at | date: 'd MMM') : 'Never signed in' }}</span>
                      </span>
                    </span>
                  </div>
                </td>
                <td class="ui-td align-middle">
                  @if (u.id === meId() || !u.is_active) {
                    <span class="inline-flex items-center gap-1.5 text-xs text-slate-700">
                      <i class="pi text-slate-400" [class]="roleIcons[u.role]" style="font-size: 0.65rem"></i>{{ roleLabels[u.role] }}
                    </span>
                  } @else {
                    <app-select [options]="roleOptions" [value]="u.role" [disabled]="busy().has(u.id)" (valueChange)="changeRole(u, $event)" />
                  }
                </td>
                <td class="ui-td hidden align-middle md:table-cell">
                  @if (!u.is_active) {
                    <span class="chip-neutral">Deactivated</span>
                  } @else if (u.locked) {
                    <span class="chip-red" title="Too many wrong passwords; unlocks by itself after 15 minutes"><i class="pi pi-lock" style="font-size: 0.5rem"></i> Locked</span>
                  } @else if (u.must_change_password) {
                    <span class="chip-amber" title="Has a temporary password and must choose their own at sign-in">Invited</span>
                  } @else {
                    <span class="chip-green">Active</span>
                  }
                </td>
                <td class="ui-td hidden align-middle text-[0.7rem] text-slate-500 md:table-cell">{{ u.last_login_at ? (u.last_login_at | date: 'd MMM, HH:mm') : 'Never' }}</td>
                <td class="ui-td align-middle">
                  <div class="flex justify-end gap-0.5">
                    @if (u.locked && u.is_active) {
                      <button type="button" class="btn-icon" title="Unlock now" [attr.aria-label]="'Unlock ' + u.email" (click)="unlock(u)">
                        <i class="pi pi-lock-open" style="font-size: 0.7rem"></i>
                      </button>
                    }
                    @if (u.id !== meId()) {
                      @if (u.is_active) {
                        <button type="button" class="btn-icon" title="Reset password" [attr.aria-label]="'Reset the password of ' + u.email" (click)="resetPassword(u)">
                          <i class="pi pi-key" style="font-size: 0.7rem"></i>
                        </button>
                        <button type="button" class="btn-icon-danger" title="Deactivate" [attr.aria-label]="'Deactivate ' + u.email" (click)="setActive(u, false)">
                          <i class="pi pi-ban" style="font-size: 0.7rem"></i>
                        </button>
                      } @else {
                        <button type="button" class="btn-icon" title="Reactivate" [attr.aria-label]="'Reactivate ' + u.email" (click)="setActive(u, true)">
                          <i class="pi pi-replay" style="font-size: 0.7rem"></i>
                        </button>
                      }
                    }
                  </div>
                </td>
              </tr>
            } @empty {
              <tr><td class="ui-td py-8 text-center text-slate-400" colspan="5">{{ loading() ? 'Loading…' : 'No users.' }}</td></tr>
            }
          </tbody>
        </table>
      </div>
    </section>

    <!-- What each role can do -->
    <div class="grid gap-3 md:grid-cols-3">
      @for (r of roles; track r) {
        <section class="card p-4">
          <p class="flex items-center gap-2 text-xs font-semibold text-slate-800">
            <span class="flex h-7 w-7 items-center justify-center rounded-full bg-blue-50 text-blue-600"><i class="pi" [class]="roleIcons[r]" style="font-size: 0.7rem"></i></span>
            {{ roleLabels[r] }}
            <span class="ml-auto text-[0.65rem] font-normal text-slate-400">{{ countByRole()[r] ?? 0 }} active</span>
          </p>
          <ul class="mt-3 space-y-1.5">
            @for (line of roleCan[r]; track line) {
              <li class="flex gap-1.5 text-[0.7rem] leading-relaxed text-slate-600"><i class="pi pi-check mt-0.5 text-emerald-500" style="font-size: 0.55rem"></i>{{ line }}</li>
            }
          </ul>
        </section>
      }
    </div>

    <!-- Add user -->
    <app-modal [(open)]="addOpen" [title]="created() ? 'User added' : 'Add a user'" [subtitle]="created() ? null : 'They get a temporary password and choose their own when they first sign in.'" icon="pi-user-plus">
      @if (created(); as c) {
        <div class="modal-body">
          <p class="text-xs leading-relaxed text-slate-600">
            Send <strong>{{ c.user.full_name }}</strong> the link to WatchBot, their email <strong>{{ c.user.email }}</strong> and this temporary password.
          </p>
          <div class="flex items-center gap-2 rounded-lg bg-slate-50 p-2 pl-3">
            <code class="min-w-0 flex-1 truncate font-mono text-sm text-slate-900">{{ c.temporary_password }}</code>
            <button type="button" class="btn-secondary h-8" (click)="copy(c.temporary_password)"><i class="pi pi-copy" style="font-size: 0.65rem"></i> Copy</button>
          </div>
          <p class="flex items-start gap-1.5 text-[0.7rem] text-amber-700"><i class="pi pi-eye-slash mt-0.5" style="font-size: 0.6rem"></i> It won't be shown again. Lost it? Reset the password.</p>
        </div>
        <div class="modal-footer"><button type="button" class="btn-primary" (click)="addOpen.set(false)">Done</button></div>
      } @else {
        <form (ngSubmit)="add()">
          <div class="modal-body">
            <div class="grid gap-4 sm:grid-cols-2">
              <div>
                <label class="field-label" for="newName">Full name</label>
                <input id="newName" name="newName" class="form-input" autocomplete="off" [(ngModel)]="newName" />
              </div>
              <div>
                <label class="field-label" for="newEmail">Work email</label>
                <input id="newEmail" name="newEmail" type="email" class="form-input" autocomplete="off" [(ngModel)]="newEmail" />
              </div>
            </div>
            <div>
              <p class="field-label">Role</p>
              <div class="grid gap-2">
                @for (r of roles; track r) {
                  <button
                    type="button"
                    class="flex items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-all duration-150"
                    [class]="newRole() === r ? 'bg-blue-50 outline-2 outline-blue-500' : 'bg-slate-50 hover:bg-slate-100'"
                    [attr.aria-pressed]="newRole() === r"
                    (click)="newRole.set(r)"
                  >
                    <i class="pi mt-0.5 text-slate-500" [class]="roleIcons[r]" style="font-size: 0.75rem"></i>
                    <span>
                      <span class="block text-xs font-semibold text-slate-800">{{ roleLabels[r] }}</span>
                      <span class="block text-[0.7rem] leading-relaxed text-slate-500">{{ roleDescriptions[r] }}</span>
                    </span>
                  </button>
                }
              </div>
            </div>
            @if (addError(); as e) {
              <p class="flex items-center gap-1.5 text-xs text-red-600"><i class="pi pi-exclamation-circle" style="font-size: 0.65rem"></i>{{ e }}</p>
            }
          </div>
          <div class="modal-footer">
            <button type="button" class="btn-secondary" (click)="addOpen.set(false)">Cancel</button>
            <button type="submit" class="btn-primary" [disabled]="!canAdd()">
              @if (adding()) {
                <i class="pi pi-spin pi-spinner" style="font-size: 0.7rem"></i>
              }
              Add user
            </button>
          </div>
        </form>
      }
    </app-modal>

    <!-- Temporary password after a reset -->
    <app-modal [(open)]="resetOpen" title="New temporary password" icon="pi-key" size="sm">
      @if (reset(); as r) {
        <div class="modal-body">
          <p class="text-xs leading-relaxed text-slate-600">
            <strong>{{ r.user.full_name }}</strong> was signed out everywhere and must choose a new password with this one.
          </p>
          <div class="flex items-center gap-2 rounded-lg bg-slate-50 p-2 pl-3">
            <code class="min-w-0 flex-1 truncate font-mono text-sm text-slate-900">{{ r.password }}</code>
            <button type="button" class="btn-secondary h-8" (click)="copy(r.password)"><i class="pi pi-copy" style="font-size: 0.65rem"></i> Copy</button>
          </div>
          <p class="text-[0.7rem] text-amber-700">It won't be shown again.</p>
        </div>
        <div class="modal-footer"><button type="button" class="btn-primary" (click)="resetOpen.set(false)">Done</button></div>
      }
    </app-modal>
  `,
})
export class UsersComponent {
  private readonly api = inject(UserApi);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly roles = ROLES;
  protected readonly roleLabels = ROLE_LABELS;
  protected readonly roleDescriptions = ROLE_DESCRIPTIONS;
  protected readonly roleIcons = ROLE_ICONS;
  protected readonly roleCan = ROLE_CAN;
  protected readonly roleOptions = ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }));

  protected readonly users = signal<User[]>([]);
  protected readonly loading = signal(true);
  protected readonly busy = signal<ReadonlySet<string>>(new Set());
  /** Bumped to rebuild the rows, e.g. to put a role dropdown back after a refused change. */
  protected readonly rev = signal(0);
  protected readonly meId = computed(() => this.auth.user()?.id);
  protected readonly activeCount = computed(() => this.users().filter((u) => u.is_active).length);
  protected readonly countByRole = computed(() =>
    this.users()
      .filter((u) => u.is_active)
      .reduce<Partial<Record<Role, number>>>((acc, u) => ({ ...acc, [u.role]: (acc[u.role] ?? 0) + 1 }), {}),
  );

  // Add user
  protected readonly addOpen = signal(false);
  protected readonly newName = signal('');
  protected readonly newEmail = signal('');
  protected readonly newRole = signal<Role>('marketing');
  protected readonly adding = signal(false);
  protected readonly addError = signal<string | null>(null);
  protected readonly created = signal<{ user: User; temporary_password: string } | null>(null);
  protected readonly canAdd = computed(() => !!this.newName().trim() && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(this.newEmail().trim()) && !this.adding());

  // Reset password
  protected readonly resetOpen = signal(false);
  protected readonly reset = signal<{ user: User; password: string } | null>(null);

  constructor() {
    this.load();
  }

  private load(): void {
    this.api.list().subscribe({
      next: (list) => {
        this.users.set(list);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.toast.error(apiErrorMessage(err), { title: 'Could not load users' });
      },
    });
  }

  private replace(user: User): void {
    this.users.update((list) => list.map((u) => (u.id === user.id ? user : u)));
  }

  private setBusy(id: string, on: boolean): void {
    this.busy.update((set) => {
      const next = new Set(set);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  protected initials(u: User): string {
    return u.full_name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]!.toUpperCase())
      .join('');
  }

  protected openAdd(): void {
    this.newName.set('');
    this.newEmail.set('');
    this.newRole.set('marketing');
    this.addError.set(null);
    this.created.set(null);
    this.addOpen.set(true);
  }

  protected add(): void {
    if (!this.canAdd()) return;
    this.adding.set(true);
    this.addError.set(null);
    this.api.create({ full_name: this.newName().trim(), email: this.newEmail().trim(), role: this.newRole() }).subscribe({
      next: (result) => {
        this.adding.set(false);
        this.created.set(result);
        this.users.update((list) => [...list, result.user].sort((a, b) => a.full_name.localeCompare(b.full_name)));
      },
      error: (err) => {
        this.adding.set(false);
        this.addError.set(apiErrorMessage(err));
      },
    });
  }

  protected changeRole(user: User, role: string | null): void {
    if (!role || role === user.role) return;
    this.setBusy(user.id, true);
    this.api.update(user.id, { role: role as Role }).subscribe({
      next: (updated) => {
        this.setBusy(user.id, false);
        this.replace(updated);
        this.toast.success(`${updated.full_name} is now ${ROLE_LABELS[updated.role]}. It applies on their next click.`, { title: 'Role changed' });
      },
      error: (err) => {
        this.setBusy(user.id, false);
        this.rev.update((n) => n + 1); // put the dropdown back to the real role
        this.toast.error(apiErrorMessage(err), { title: 'Could not change the role' });
      },
    });
  }

  protected async setActive(user: User, active: boolean): Promise<void> {
    if (!active) {
      const ok = await this.confirm.ask({
        title: `Deactivate ${user.full_name}?`,
        message: 'They are signed out at once and can no longer sign in. Their past work and activity stay. You can reactivate them later.',
        confirmLabel: 'Deactivate',
      });
      if (!ok) return;
    }
    this.setBusy(user.id, true);
    this.api.update(user.id, { is_active: active }).subscribe({
      next: (updated) => {
        this.setBusy(user.id, false);
        this.replace(updated);
        this.toast.success(active ? `${updated.full_name} can sign in again.` : `${updated.full_name} was signed out and can't sign in.`, {
          title: active ? 'User reactivated' : 'User deactivated',
        });
      },
      error: (err) => {
        this.setBusy(user.id, false);
        this.toast.error(apiErrorMessage(err), { title: 'Could not update the user' });
      },
    });
  }

  protected async resetPassword(user: User): Promise<void> {
    const ok = await this.confirm.ask({
      title: `Reset the password of ${user.full_name}?`,
      message: 'Their current password stops working and they are signed out everywhere. You get a temporary password to send them.',
      confirmLabel: 'Reset password',
    });
    if (!ok) return;
    this.api.resetPassword(user.id).subscribe({
      next: ({ temporary_password }) => {
        this.replace({ ...user, must_change_password: true, locked: false });
        this.reset.set({ user, password: temporary_password });
        this.resetOpen.set(true);
      },
      error: (err) => this.toast.error(apiErrorMessage(err), { title: 'Could not reset the password' }),
    });
  }

  protected unlock(user: User): void {
    this.api.unlock(user.id).subscribe({
      next: (updated) => {
        this.replace(updated);
        this.toast.success(`${updated.full_name} can try signing in again.`, { title: 'Account unlocked' });
      },
      error: (err) => this.toast.error(apiErrorMessage(err), { title: 'Could not unlock' }),
    });
  }

  protected copy(text: string): void {
    navigator.clipboard.writeText(text).then(
      () => this.toast.success('Send it through a private channel.', { title: 'Temporary password copied' }),
      () => this.toast.error('Your browser blocked clipboard access. Select the password and copy it.', { title: 'Copy failed' }),
    );
  }
}
