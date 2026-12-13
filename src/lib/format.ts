export const TAB_BAR_SPACE = 124;

export const money = (n: number | null | undefined) =>
  n === null || n === undefined ? '—' : `$${n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

export const compact = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k` : String(n));

/** True for a YYYY-MM-DD date that exists in the calendar (not 2026-02-31). */
export function isRealDate(s: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function shortDate(iso: string | null | undefined) {
  if (!iso) return '';
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function relativeDue(iso: string | null) {
  if (!iso) return null;
  const due = new Date(`${iso}T00:00:00`).getTime();
  const today = new Date(new Date().toDateString()).getTime();
  const days = Math.round((due - today) / 86_400_000);
  if (days === 0) return { label: 'Due today', tone: 'warning' as const };
  if (days === 1) return { label: 'Due tomorrow', tone: 'warning' as const };
  if (days < 0) return { label: `${-days}d overdue`, tone: 'danger' as const };
  return { label: `Due ${shortDate(iso)}`, tone: 'neutral' as const };
}

export const STATUS_LABEL: Record<string, string> = {
  todo: 'To do', in_progress: 'In progress', done: 'Done', active: 'Active', draft: 'Draft', archived: 'Archived',
};

export const statusTone = (s: string) =>
  (({ done: 'success', in_progress: 'info', todo: 'warning', active: 'success', draft: 'neutral', archived: 'neutral' }) as const)[
    s as 'done'
  ] ?? 'neutral';

export function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

/** Deterministic icon per category for visual variety without images. */
export function categoryIcon(name?: string | null): string {
  const map: Record<string, string> = {
    Audio: 'headset', Home: 'home', Accessories: 'bag-handle', Wearables: 'watch',
    Logistics: 'cube', Facilities: 'business', Finance: 'card', IT: 'hardware-chip',
    Design: 'color-palette', Engineering: 'code-slash', Leadership: 'people', Data: 'analytics',
  };
  return map[name ?? ''] ?? 'sparkles';
}
