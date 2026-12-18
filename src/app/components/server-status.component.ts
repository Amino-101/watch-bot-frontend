import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { LogoComponent } from './logo.component';

/** Full-page "can't reach the server" state, shown instead of a blank page while the app retries. */
@Component({
  selector: 'app-server-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LogoComponent],
  template: `
    <div class="flex min-h-dvh items-center justify-center bg-slate-50 px-4">
      <div class="w-full max-w-sm text-center">
        <app-logo class="mb-6 inline-flex" [size]="40" [wordmark]="true" tone="light" />
        <div class="card px-6 py-7">
          <i class="pi pi-spin pi-spinner text-blue-600" style="font-size: 1.1rem"></i>
          <h1 class="mt-3 text-sm font-semibold text-slate-900">Can't reach {{ appName() }}'s server</h1>
          <p class="mt-1 text-xs leading-relaxed text-slate-500">
            It may be restarting. Trying again {{ retryIn() > 0 ? 'in ' + retryIn() + ' s' : 'now' }}…
          </p>
          <button type="button" class="btn-secondary mt-4" (click)="retry.emit()">Try now</button>
        </div>
      </div>
    </div>
  `,
})
export class ServerStatusComponent {
  readonly appName = input.required<string>();
  readonly retryIn = input(0);
  readonly retry = output<void>();
}
