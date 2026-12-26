import { expect, it } from 'vitest';
import { emptySourceData } from '../src/store/data';
import { buildHomeRows, lastAddedFavorites } from '../src/store/home';
import type { Item } from '../src/types';

it('marks only favorite series among the last added ones as new', () => {
  const shows: Item[] = Array.from({ length: 25 }, (_, i) => ({ id: String(i + 1), kind: 'series', name: `Show ${i + 1}`, categoryId: '1', added: i + 1 }));
  const old = shows[0];
  const film: Item = { id: '25', kind: 'movie', name: 'Film', categoryId: '1' };
  const saved = { ...emptySourceData(), favorites: [old, film, shows[24]], recent: [old] };
  const rows = buildHomeRows({ series: { categories: [{ id: '1', name: 'Drama' }], items: shows } }, saved);
  // The old one is on Home too, but only because it was opened.
  expect(rows[0].items).toContain(old);
  expect(lastAddedFavorites(rows, saved)).toEqual([shows[24]]);
});
