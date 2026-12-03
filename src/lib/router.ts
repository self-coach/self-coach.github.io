import { createSignal, onCleanup } from 'solid-js';

export type Route = string[];

function parseHash(): Route {
  return location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
}

export function createRoute() {
  const [route, setRoute] = createSignal<Route>(parseHash());
  const onHash = () => setRoute(parseHash());
  window.addEventListener('hashchange', onHash);
  onCleanup(() => window.removeEventListener('hashchange', onHash));
  return route;
}

export function nav(...parts: string[]) {
  location.hash = '#/' + parts.join('/');
}

/** Deep link for external use (calendar events etc.) */
export function deepLink(...parts: string[]) {
  return location.origin + import.meta.env.BASE_URL + '#/' + parts.join('/');
}
