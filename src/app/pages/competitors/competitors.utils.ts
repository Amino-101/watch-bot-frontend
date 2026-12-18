import { SegmentOption } from '../../components/segmented.component';
import { SEGMENTS } from '../../content/labels';
import { Competitor } from '../../models/api.models';

/** How a competitor's sources are doing: how many fail, and whether none has been read yet. */
export function sourceHealth(c: Competitor): { failing: number; never: boolean } {
  return {
    failing: c.sources.filter((s) => s.is_active && s.last_status === 'error').length,
    never: c.sources.every((s) => s.last_status === 'never'),
  };
}

/** Watched first, then core rivals, then by name. */
export function sortCompetitors(list: Competitor[]): Competitor[] {
  return [...list].sort((a, b) => Number(b.is_active) - Number(a.is_active) || a.priority - b.priority || a.name.localeCompare(b.name));
}

/** "All" plus every segment in use, with counts, for the segmented filter. */
export function segmentOptions(list: Competitor[]): SegmentOption[] {
  const segments = [...SEGMENTS, ...new Set(list.map((c) => c.segment).filter((s) => !SEGMENTS.includes(s)))];
  return [
    { value: '', label: 'All', count: list.length },
    ...segments
      .map((s) => ({ value: s, label: s.replace(' & hybrid', '').replace(' & SaaS', '').replace(' & tech', ''), title: s, count: list.filter((c) => c.segment === s).length }))
      .filter((t) => t.count),
  ];
}
