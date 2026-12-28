/** What the Home screen shows: what you opened last, then the newest of each category. */
import type { Catalog, Item, Kind } from '../types';
import { homeRecent, type HomeRecent, type SourceData } from './data';

export const ROW_LIMIT = 20;

export interface HomeRow {
  id: string;
  /** Built-in rows are named by the screen; category rows carry the provider's name. */
  type: 'recent' | 'category';
  name?: string;
  kind?: Kind;
  items: Item[];
}

export type HomeCatalogs = Partial<Record<Kind, Catalog>>;

const newestFirst = (a: Item, b: Item) => (b.added ?? 0) - (a.added ?? 0);

/** One row per category that has something in it, pinned ones flagged so they can lead. */
function categoryRows(kind: Kind, catalog: Catalog | undefined, pinned: string[]) {
  if (!catalog) return [];
  const byCategory = new Map<string, Item[]>();
  for (const item of catalog.items) {
    const list = byCategory.get(item.categoryId);
    if (list) list.push(item);
    else byCategory.set(item.categoryId, [item]);
  }
  return catalog.categories
    .filter((c) => byCategory.has(c.id))
    .map((c) => ({
      pinned: pinned.indexOf(c.id) >= 0,
      row: {
        id: `${kind}:${c.id}`,
        type: 'category' as const,
        name: c.name,
        kind,
        items: byCategory.get(c.id)!.sort(newestFirst).slice(0, ROW_LIMIT),
      } as HomeRow,
    }));
}

/** The favorite series among the last added ones, which are the ones in Home's "Latest in" rows. Only these can be NEW. */
export const lastAddedFavorites = (rows: HomeRow[], saved: SourceData): Item[] =>
  saved.favorites.filter((f) => f.kind === 'series'
    && rows.some((r) => r.type === 'category' && r.items.some((i) => i.kind === 'series' && i.id === f.id)));

/** The rows below "Recently opened". They go through the whole playlist, so they are only worked out again when it or the pins change. */
export function buildCategoryRows(catalogs: HomeCatalogs, pinned: SourceData['pinned']): HomeRow[] {
  const movies = catalogs.movie?.items ?? [];
  const series = catalogs.series?.items ?? [];
  const channelsOnly = !movies.length && !series.length;
  // Movie and series categories take turns, so series aren't buried under every movie category.
  const first = categoryRows(channelsOnly ? 'live' : 'movie', channelsOnly ? catalogs.live : catalogs.movie,
    pinned[channelsOnly ? 'live' : 'movie']);
  const second = channelsOnly ? [] : categoryRows('series', catalogs.series, pinned.series);
  const mixed: { pinned: boolean; row: HomeRow }[] = [];
  for (let i = 0; i < Math.max(first.length, second.length); i++) {
    if (first[i]) mixed.push(first[i]);
    if (second[i]) mixed.push(second[i]);
  }
  return mixed.filter((c) => c.pinned).concat(mixed.filter((c) => !c.pinned)).map((c) => c.row);
}

export function withRecent(rows: HomeRow[], saved: SourceData, show: HomeRecent = ['series']): HomeRow[] {
  const recent = homeRecent(saved, show).slice(0, ROW_LIMIT);
  return recent.length ? [{ id: 'recent', type: 'recent' as const, items: recent }, ...rows] : rows;
}

export const buildHomeRows = (catalogs: HomeCatalogs, saved: SourceData, show?: HomeRecent): HomeRow[] =>
  withRecent(buildCategoryRows(catalogs, saved.pinned), saved, show);
