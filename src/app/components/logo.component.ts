import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * The WatchBot mark: a flat blue tile with a radar sweep, an abstract picture of keeping watch on
 * the market. Flat colour only, no gradients; public/favicon.svg is the same drawing. `wordmark`
 * adds the name (and an optional line under it); `tone` sets the text colours for the dark sidebar
 * or a light page.
 */
@Component({
  selector: 'app-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex items-center gap-2.5' },
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 32 32" role="img" aria-label="WatchBot" class="shrink-0">
      <rect width="32" height="32" rx="7" fill="#2563eb" />
      <circle cx="16" cy="16" r="9.5" fill="none" stroke="#ffffff" stroke-opacity="0.5" stroke-width="2" />
      <path d="M16 16 L16 6.5 A9.5 9.5 0 0 1 24.2 11.25 Z" fill="#ffffff" fill-opacity="0.5" />
      <circle cx="16" cy="16" r="3" fill="#ffffff" />
    </svg>
    @if (wordmark()) {
      <span class="min-w-0 leading-tight">
        <span class="block font-semibold tracking-tight" [class]="tone() === 'dark' ? 'text-white' : 'text-slate-900'" [style.font-size.rem]="size() / 36">WatchBot</span>
        @if (tagline()) {
          <span class="block truncate text-[0.65rem]" [class]="tone() === 'dark' ? 'text-slate-400' : 'text-slate-500'">{{ tagline() }}</span>
        }
      </span>
    }
  `,
})
export class LogoComponent {
  /** Mark size in pixels. */
  readonly size = input(32);
  readonly wordmark = input(false);
  readonly tagline = input<string | null>('Competitive intelligence');
  /** 'dark' for the brand sidebar and top bar, 'light' for light pages. */
  readonly tone = input<'dark' | 'light'>('dark');
}
