import { useEffect, useState } from 'preact/hooks';
const now = () => decodeURIComponent(location.hash.replace(/^#\/?/, ''));
export const go = (to: string) => { location.hash = `#/${to}`; };
export function useRoute(): string[] {
  const [r, set] = useState(now());
  useEffect(() => { const f = () => { set(now()); scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return r.split('/').filter(Boolean);
}
