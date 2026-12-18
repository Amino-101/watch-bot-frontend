import { inject } from '@angular/core';
import { Router } from '@angular/router';

import { Permission } from '../../models/api.models';
import { AuthService } from '../../services/auth.service';

/** The Settings tabs, in order, with the permission each needs. */
export const SETTINGS_TABS: { path: string; label: string; icon: string; permission: Permission }[] = [
  { path: 'organization', label: 'Organization', icon: 'pi-building', permission: 'orgs:read' },
  { path: 'people', label: 'People', icon: 'pi-users', permission: 'orgs:read' },
  { path: 'ai', label: 'AI connection', icon: 'pi-microchip-ai', permission: 'analyst:read' },
  { path: 'users', label: 'Users', icon: 'pi-id-card', permission: 'users:manage' },
  { path: 'activity', label: 'Activity', icon: 'pi-history', permission: 'activity:read' },
  { path: 'organizations', label: 'Organizations', icon: 'pi-th-large', permission: 'orgs:read' },
];

/** /settings opens the first tab the user may see. */
export const firstSettingsTab = () => {
  const auth = inject(AuthService);
  const tab = SETTINGS_TABS.find((t) => auth.can(t.permission));
  return inject(Router).parseUrl(tab ? `/settings/${tab.path}` : auth.home());
};
