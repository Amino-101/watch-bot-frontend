import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { LogoComponent } from '../logo.component';

/** The centred card used by sign-in, first-run setup and "choose your password". */
@Component({
  selector: 'app-auth-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LogoComponent],
  template: `
    <div class="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-10">
      <app-logo class="mb-6" [size]="40" [wordmark]="true" tone="light" />
      <div class="card w-full max-w-sm p-6">
        <h1 class="text-base font-semibold text-slate-900">{{ title() }}</h1>
        @if (subtitle()) {
          <p class="mt-1 text-xs leading-relaxed text-slate-500">{{ subtitle() }}</p>
        }
        <div class="mt-5"><ng-content /></div>
      </div>
      <p class="mt-6 max-w-sm text-center text-[0.65rem] leading-relaxed text-slate-400"><ng-content select="[auth-footer]" /></p>
    </div>
  `,
})
export class AuthCardComponent {
  readonly title = input.required<string>();
  readonly subtitle = input<string | null>(null);
}
