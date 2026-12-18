import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { OrgMembersComponent } from '../../components/org-members.component';
import { AuthService } from '../../services/auth.service';
import { OrgContextService } from '../../services/org-context.service';

/** Settings → People: who works on the selected organization. Owners and admins change it. */
@Component({
  selector: 'app-people',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [OrgMembersComponent],
  template: `
    @if (ctx.selected(); as org) {
      <app-org-members [orgId]="org.id" [canManage]="canManage()" />
    } @else if (ctx.loaded()) {
      <p class="card px-6 py-8 text-center text-xs text-slate-500">No organization yet.</p>
    }
  `,
})
export class PeopleComponent {
  protected readonly ctx = inject(OrgContextService);
  private readonly auth = inject(AuthService);
  protected readonly canManage = computed(() => this.auth.user()?.role === 'admin' || this.ctx.selected()?.my_role === 'owner');
}
