/**
 * Where the opening of a movie or episode is. The file doesn't say, so this asks TheIntroDB (theintrodb.org),
 * a free database that viewers fill in. It needs to know exactly which title it is. Many providers send the title's
 * TMDB number for that; for a series without one, TVmaze (tvmaze.com) is asked for its number by name and year.
 */
export interface Intro {
  /** In seconds. */
  start: number;
  end: number;
}

/** A title's number at themoviedb.org or, for a series, at thetvdb.com. */
export type TitleId = { tmdb: string } | { tvdb: string };

type Title = TitleId & {
  season?: number;
  episode?: number;
  /** In seconds. Helps to tell different cuts apart. */
  duration: number;
};

export function introUrl(title: Title): string {
  const id = 'tmdb' in title ? `tmdb_id=${encodeURIComponent(title.tmdb)}` : `tvdb_id=${encodeURIComponent(title.tvdb)}`;
  const which = title.episode === undefined ? '' : `&season=${title.season}&episode=${title.episode}`;
  return `https://api.theintrodb.org/v4/media?${id}${which}&duration_ms=${Math.round(title.duration * 1000)}`;
}

/** What to search a provider's title by: without its tags, and then also without a prefix like "EN - ". */
export function searchNames(name: string): string[] {
  const plain = name
    .replace(/\[[^\]]*\]|\([^)]*\)|\|[^|]{1,12}\|/g, ' ')
    .replace(/\b(4K|8K|UHD|FHD|HDR|HD|SD|HEVC|H265|1080p|720p|MULTI|DUAL|DUBBED|SUBBED)\b/gi, ' ')
    .replace(/[\s\-:|]+$|^[\s\-:|]+/g, '')
    .replace(/\s+/g, ' ');
  const rest = plain.replace(/^[A-Z0-9+]{2,6}\s*[-:|]\s*/, '');
  return [plain, rest].filter((n, i, all) => n && all.indexOf(n) === i);
}

/** Only the letters and digits, so "Kuruluş: Osman" and "Kurulus Osman" are the same. */
const letters = (name: string) =>
  name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ı/g, 'i').replace(/&/g, 'and').replace(/[^\p{L}\p{N}]/gu, '');

/**
 * The number of the show meant by this name, from TVmaze's search results. Nothing when it could be several:
 * another show's intro would make the button appear at the wrong moment.
 */
export function pickShow(results: unknown, name: string, year?: string): string | undefined {
  if (!Array.isArray(results)) return undefined;
  const shows = results.map((r) => ({
    tvdb: r?.show?.externals?.thetvdb as number | null | undefined,
    name: letters(String(r?.show?.name ?? '')),
    year: Number(String(r?.show?.premiered ?? '').slice(0, 4)),
  }));
  const wanted = Number(year);
  const same = shows.filter((s) => s.name === letters(name));
  // Providers are often a year off, or give the year of the newest season.
  const found = same.length === 1 && (!wanted || same[0].year <= wanted + 1) ? same
    : wanted && same.length ? [0, 1].map((off) => same.filter((s) => Math.abs(s.year - wanted) === off)).find((s) => s.length) ?? []
    // Known by another name in English, like Money Heist.
    : wanted ? shows.filter((s) => s.year === wanted) : [];
  return found.length === 1 && found[0].tvdb ? String(found[0].tvdb) : undefined;
}

const known = new Map<string, string | undefined>();

/** A series' number by its name. The year may also be in the name, as in "Friends (1994)". */
export async function findShow(name: string, year?: string): Promise<TitleId | undefined> {
  const from = name.match(/\((19|20)\d\d\)/)?.[0].slice(1, 5) ?? year;
  const key = `${name} ${from}`;
  if (!known.has(key)) {
    let tvdb: string | undefined;
    for (const search of searchNames(name)) {
      const response = await fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(search)}`);
      // Not remembered, so it is tried again with the next episode.
      if (!response.ok) return undefined;
      tvdb = pickShow(await response.json(), search, from);
      if (tvdb) break;
    }
    known.set(key, tvdb);
  }
  const tvdb = known.get(key);
  return tvdb ? { tvdb } : undefined;
}

/** The first usable opening in an answer. One without a start begins with the video. */
export function readIntro(answer: unknown, duration: number): Intro | undefined {
  const list = (answer as { intro?: unknown } | null)?.intro;
  if (!Array.isArray(list)) return undefined;
  return list
    .map((part) => ({ start: Number(part?.start_ms ?? 0) / 1000, end: Number(part?.end_ms) / 1000 }))
    .find(({ start, end }) => start >= 0 && end - start >= 5 && end < duration);
}

export async function findIntro(
  { name, year, tmdb, ...part }: { name: string; year?: string; tmdb?: string; season?: number; episode?: number; duration: number },
): Promise<Intro | undefined> {
  try {
    const id = tmdb ? { tmdb } : part.episode === undefined ? undefined : await findShow(name, year);
    if (!id) return undefined;
    const response = await fetch(introUrl({ ...id, ...part }));
    return response.ok ? readIntro(await response.json(), part.duration) : undefined;
  } catch {
    // Offline, or the service is gone: there is just no button.
    return undefined;
  }
}
