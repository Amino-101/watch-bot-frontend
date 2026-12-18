import { Injectable, signal } from '@angular/core';

export type ToastKind = 'success' | 'error' | 'info' | 'warning';

export interface ToastOptions {
  /** Bold first line; the message goes underneath. */
  title?: string;
  /** Milliseconds before it closes itself; 0 keeps it until dismissed. */
  duration?: number;
  /** One optional button, e.g. "Undo" or "View results". */
  action?: { label: string; run: () => void };
}

export interface Toast extends ToastOptions {
  id: number;
  kind: ToastKind;
  message: string;
}

const DEFAULT_DURATION: Record<ToastKind, number> = { success: 4000, info: 4000, warning: 6000, error: 7000 };
const MAX_VISIBLE = 4;

/**
 * App-wide notifications, rendered once by <app-toasts> in AppComponent.
 * Use for the outcome of an action (saved, deleted, copied, failed); keep inline banners for page state.
 */
@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<Toast[]>([]);
  private nextId = 1;
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();

  success(message: string, options?: ToastOptions): number {
    return this.show('success', message, options);
  }

  error(message: string, options?: ToastOptions): number {
    return this.show('error', message, options);
  }

  info(message: string, options?: ToastOptions): number {
    return this.show('info', message, options);
  }

  warning(message: string, options?: ToastOptions): number {
    return this.show('warning', message, options);
  }

  show(kind: ToastKind, message: string, options: ToastOptions = {}): number {
    const toast: Toast = { ...options, id: this.nextId++, kind, message };
    this.toasts.update((list) => {
      const next = [...list, toast];
      for (const dropped of next.slice(0, Math.max(0, next.length - MAX_VISIBLE))) this.clearTimer(dropped.id);
      return next.slice(-MAX_VISIBLE);
    });
    this.schedule(toast, options.duration ?? DEFAULT_DURATION[kind]);
    return toast.id;
  }

  dismiss(id: number): void {
    this.clearTimer(id);
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }

  /** Hovering a toast holds it open; leaving gives a short grace period. */
  hold(id: number): void {
    this.clearTimer(id);
  }

  release(id: number): void {
    const toast = this.toasts().find((t) => t.id === id);
    if (toast && toast.duration !== 0) this.schedule(toast, 2000);
  }

  private schedule(toast: Toast, duration: number): void {
    if (duration > 0) this.timers.set(toast.id, setTimeout(() => this.dismiss(toast.id), duration));
  }

  private clearTimer(id: number): void {
    clearTimeout(this.timers.get(id));
    this.timers.delete(id);
  }
}
