import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { ToastKind, ToastService } from '../services/toast.service';

const LOOK: Record<ToastKind, { icon: string; circle: string }> = {
  success: { icon: 'pi-check', circle: 'bg-emerald-50 text-emerald-600' },
  error: { icon: 'pi-times', circle: 'bg-red-50 text-red-600' },
  warning: { icon: 'pi-exclamation-triangle', circle: 'bg-amber-50 text-amber-600' },
  info: { icon: 'pi-info', circle: 'bg-blue-50 text-blue-600' },
};

/** The stack of notifications from ToastService, bottom-right. Rendered once in AppComponent. */
@Component({
  selector: 'app-toasts',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-[22rem] max-w-[calc(100vw-2rem)] flex-col gap-2" aria-live="polite">
      @for (t of toast.toasts(); track t.id) {
        <div
          class="animate-toast-in pointer-events-auto flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 pr-2"
          [attr.role]="t.kind === 'error' ? 'alert' : 'status'"
          (mouseenter)="toast.hold(t.id)"
          (mouseleave)="toast.release(t.id)"
        >
          <span class="mt-px flex h-7 w-7 shrink-0 items-center justify-center rounded-full" [class]="look[t.kind].circle">
            <i class="pi" [class]="look[t.kind].icon" style="font-size: 0.7rem"></i>
          </span>
          <div class="min-w-0 flex-1 py-0.5">
            @if (t.title) {
              <p class="text-xs font-semibold text-slate-800">{{ t.title }}</p>
            }
            <p class="text-xs leading-relaxed break-words" [class]="t.title ? 'text-slate-500' : 'text-slate-700'">{{ t.message }}</p>
            @if (t.action; as a) {
              <button type="button" class="mt-1.5 text-xs font-semibold text-blue-600 hover:underline" (click)="a.run(); toast.dismiss(t.id)">{{ a.label }}</button>
            }
          </div>
          <button type="button" class="btn-icon h-6 w-6 shrink-0" aria-label="Dismiss" (click)="toast.dismiss(t.id)">
            <i class="pi pi-times" style="font-size: 0.6rem"></i>
          </button>
        </div>
      }
    </div>
  `,
})
export class ToastsComponent {
  protected readonly toast = inject(ToastService);
  protected readonly look = LOOK;
}
