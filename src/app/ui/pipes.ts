import { Pipe, PipeTransform } from '@angular/core';

import { JobStatus } from '../models/api.models';
import { ago, hostOf, shortDateTime, utc } from './format';
import { STATUS_CLASSES, STATUS_LABELS } from './status';

/** `{{ iso | ago }}` → "3 days ago". */
@Pipe({ name: 'ago' })
export class AgoPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return ago(value);
  }
}

/** `{{ iso | utc | date: '…' }}`: backend timestamps as real UTC dates. */
@Pipe({ name: 'utc' })
export class UtcPipe implements PipeTransform {
  transform(value: string | null | undefined): Date | null {
    return utc(value);
  }
}

/** `{{ iso | shortDateTime }}` → "18 Nov, 11:06". */
@Pipe({ name: 'shortDateTime' })
export class ShortDateTimePipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return shortDateTime(value);
  }
}

/** `{{ url | host }}` → "example.com". */
@Pipe({ name: 'host' })
export class HostPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return hostOf(value);
  }
}

/** `{{ run.status | statusLabel }}` → "Queued". */
@Pipe({ name: 'statusLabel' })
export class StatusLabelPipe implements PipeTransform {
  transform(value: JobStatus): string {
    return STATUS_LABELS[value] ?? value;
  }
}

/** `[class]="run.status | statusClass"`: the chip colours for a status. */
@Pipe({ name: 'statusClass' })
export class StatusClassPipe implements PipeTransform {
  transform(value: JobStatus): string {
    return STATUS_CLASSES[value] ?? '';
  }
}

/** The date and status pipes most pages need, in one import. */
export const UI_PIPES = [AgoPipe, UtcPipe, ShortDateTimePipe, HostPipe, StatusLabelPipe, StatusClassPipe] as const;
