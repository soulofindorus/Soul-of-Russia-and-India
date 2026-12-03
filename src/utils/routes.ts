// Page addresses use real paths (/heritage, /language/lesson/x) so search engines
// can index each section. Old #hash links (e.g. /#heritage) keep working: they are
// converted to the matching path on load.

export const ROUTE_CHANGED_EVENT = 'sri:route-changed';

export const SECTION_IDS = [
  'home',
  'heritage',
  'archaeology',
  'victory',
  'articles',
  'language',
  'opportunities',
  'connections',
  'literature',
  'games',
  'achievements',
  'about',
] as const;

export type SectionId = (typeof SECTION_IDS)[number];

function cleanSegments(raw: string): string[] {
  return raw
    .split('/')
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      try {
        return decodeURIComponent(p);
      } catch {
        return p;
      }
    });
}

/** If the URL still uses an old #hash route, move it to the path form (no reload). */
export function migrateLegacyHashRoute(): void {
  if (typeof window === 'undefined') return;
  const hash = window.location.hash.replace(/^#/, '').trim();
  if (!hash) return;
  const segments = cleanSegments(hash.toLowerCase().startsWith('language') ? hash : hash.toLowerCase());
  if (!segments.length || !(SECTION_IDS as readonly string[]).includes(segments[0].toLowerCase())) return;
  const path = segments[0].toLowerCase() === 'home' ? '/' : `/${segments.join('/')}`;
  window.history.replaceState(window.history.state, '', path + window.location.search);
}

/** Current path split into parts, e.g. ['language', 'lesson', 'lesson-a0-1']. */
export function getRouteSegments(): string[] {
  if (typeof window === 'undefined') return [];
  return cleanSegments(window.location.pathname);
}

export function getSectionFromLocation(): SectionId {
  const first = (getRouteSegments()[0] || 'home').toLowerCase();
  return (SECTION_IDS as readonly string[]).includes(first) ? (first as SectionId) : 'home';
}

/** Go to a path without reloading the page, and tell listeners the route changed. */
export function navigateToPath(path: string, options: { replace?: boolean } = {}): void {
  if (typeof window === 'undefined') return;
  const target = path.startsWith('/') ? path : `/${path}`;
  if (window.location.pathname === target && !window.location.hash) return;
  if (options.replace) {
    window.history.replaceState(null, '', target + window.location.search);
  } else {
    window.history.pushState(null, '', target + window.location.search);
  }
  window.dispatchEvent(new Event(ROUTE_CHANGED_EVENT));
}

export function sectionPath(section: string): string {
  return section === 'home' ? '/' : `/${section}`;
}
