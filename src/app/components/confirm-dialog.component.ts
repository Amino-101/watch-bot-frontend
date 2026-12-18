import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { ConfirmService } from '../services/confirm.service';
import { ModalComponent } from './modal.component';

/** Renders ConfirmService requests with the shared modal. Mounted once in AppComponent. */
@Component({
  selector: 'app-confirm-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ModalComponent],
  template: `
    <app-modal
      [open]="!!confirm.pending()"
      (openChange)="!$event && confirm.answer(false)"
      [title]="confirm.pending()?.title ?? ''"
      icon="pi-exclamation-triangle"
      tone="red"
      size="sm"
    >
      <p class="px-5 pb-1 pl-16 text-xs leading-relaxed text-slate-600">{{ confirm.pending()?.message }}</p>
      <div class="modal-footer">
        <button type="button" class="btn-secondary" (click)="confirm.answer(false)">Cancel</button>
        <button type="button" class="btn-danger" (click)="confirm.answer(true)">{{ confirm.pending()?.confirmLabel ?? 'Delete' }}</button>
      </div>
    </app-modal>
  `,
})
export class ConfirmDialogComponent {
  protected readonly confirm = inject(ConfirmService);
}
