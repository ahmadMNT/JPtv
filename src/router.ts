import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import { addLatest } from './store/store';
import type { Episode, Item, Kind } from './types';

export type Route =
  | { name: 'home' }
  | { name: 'browse'; kind: Kind }
  | { name: 'favorites' }
  /** `kind` limits the search to one section; `from` is the top-menu tab that stays highlighted. */
  | { name: 'search'; kind?: Kind; from?: string }
  | { name: 'settings' }
  | { name: 'welcome' }
  /** `edit` is the id of a saved playlist whose details are being changed. */
  | { name: 'add'; type: 'm3u' | 'xtream'; edit?: string }
  | { name: 'details'; item: Item }
  /** `queue` is the channel list for zapping; `episode` and `episodes` are set when playing a series. */
  | { name: 'player'; item: Item; queue?: Item[]; episode?: Episode; episodes?: Episode[] };

export interface Entry {
  id: number;
  route: Route;
}

/**
 * The screens after a top-menu section is chosen. A section replaces what was open; Search lies over it,
 * so Back returns there.
 */
export function openTab(stack: Entry[], next: Entry): Entry[] {
  if (next.route.name === 'home') return [stack[0]];
  if (next.route.name !== 'search') return [stack[0], next];
  const open = stack.findIndex((e) => e.route.name === 'search');
  return open >= 0 ? stack.slice(0, open + 1) : [...stack, next];
}

export interface Router {
  push: (route: Route) => void;
  back: () => void;
  /** Jump to a top-menu section. */
  tab: (route: Route) => void;
  /** Start over, after switching or adding a playlist. */
  restart: () => void;
}

export const RouterContext = createContext<Router>(null as unknown as Router);
export const useRouter = () => useContext(RouterContext);

/** What happens when a card is chosen: channels play at once, movies and series show their page. */
export function openItem(router: Router, item: Item, queue?: Item[]) {
  if (item.kind !== 'live') return router.push({ name: 'details', item });
  // Movies and series count as opened once something plays, not when their page is only looked at.
  addLatest(item);
  router.push({ name: 'player', item, queue });
}
