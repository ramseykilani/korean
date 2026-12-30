import { Source, useSource } from './watch.ts';
const moved = new Source();
addEventListener('hashchange', () => { moved.tell(); scrollTo(0, 0); });
export const go = (to: string) => { location.hash = `#/${to}`; };
export function useRoute(): string[] {
  useSource(moved);
  const path = location.hash.replace(/^#\/?/, '');
  try { return decodeURIComponent(path).split('/').filter(Boolean); } catch { return []; }
}
