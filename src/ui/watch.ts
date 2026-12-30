/** Subscribing to something outside the component, without missing a change that lands between render and subscribe. */
import { useLayoutEffect, useReducer, useRef } from 'preact/hooks';

export class Source {
  private subs = new Set<() => void>();
  version = 0;
  tell = () => { this.version++; this.subs.forEach((f) => f()); };
  on(f: () => void) { this.subs.add(f); return () => { this.subs.delete(f); }; }
}
export function useSource(s: Source) {
  const [, again] = useReducer((n: number) => n + 1, 0), seen = useRef(s.version);
  seen.current = s.version;
  useLayoutEffect(() => {
    if (seen.current !== s.version) again(0);
    return s.on(() => again(0));
  }, [s]);
}
