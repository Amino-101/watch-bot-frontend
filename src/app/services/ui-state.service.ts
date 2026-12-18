import { Injectable, WritableSignal, effect, inject, signal, untracked } from '@angular/core';

import { AuthService } from './auth.service';

const PREFIX = 'watchbot.ui.';

/**
 * Remembers UI choices across reloads (run options, filters, tabs, pages, last page visited).
 * One place for every page, so any new screen can persist its state with one line.
 *
 * Stored in this browser only (localStorage), per signed-in user, so people sharing a computer
 * don't inherit each other's selections. Every read and write is guarded: in a private window
 * or with storage blocked the app still works, it just doesn't remember.
 */
@Injectable({ providedIn: 'root' })
export class UiStateService {
  private readonly auth = inject(AuthService);

  private storageKey(key: string): string {
    return `${PREFIX}${this.auth.user()?.id ?? 'anon'}.${key}`;
  }

  read<T>(key: string, fallback: T): T {
    try {
      // Choices saved before accounts existed are picked up once, by whoever signs in first.
      const raw = localStorage.getItem(this.storageKey(key)) ?? localStorage.getItem(PREFIX + key);
      return raw === null ? fallback : (JSON.parse(raw) as T);
    } catch {
      return fallback;
    }
  }

  write<T>(key: string, value: T): void {
    try {
      localStorage.setItem(this.storageKey(key), JSON.stringify(value));
    } catch {
      /* storage unavailable: the choice just won't be remembered */
    }
  }

  remove(key: string): void {
    try {
      localStorage.removeItem(this.storageKey(key));
    } catch {
      /* ignore */
    }
  }

  /**
   * A signal that starts from the stored value and saves every change.
   * Call from an injection context (a component constructor or field initialiser).
   */
  persisted<T>(key: string, fallback: T): WritableSignal<T> {
    const state = signal<T>(this.read(key, fallback));
    effect(() => {
      const value = state();
      untracked(() => this.write(key, value));
    });
    return state;
  }
}

/** Key for state that belongs to one organization (choices differ per client). */
export const orgKey = (orgId: string, name: string) => `org.${orgId}.${name}`;
