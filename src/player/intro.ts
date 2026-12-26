/**
 * Where the opening of a movie or episode is. The file doesn't say, so this asks TheIntroDB (theintrodb.org),
 * a free database that viewers fill in. It only gets the title's TMDB number, the episode and the length,
 * and only knows titles for which the provider sends that number.
 */
export interface Intro {
  /** In seconds. */
  start: number;
  end: number;
}

interface Title {
  tmdb: string;
  season?: number;
  episode?: number;
  /** In seconds. Helps to tell different cuts apart. */
  duration: number;
}

export function introUrl({ tmdb, season, episode, duration }: Title): string {
  const which = episode === undefined ? '' : `&season=${season}&episode=${episode}`;
  return `https://api.theintrodb.org/v4/media?tmdb_id=${encodeURIComponent(tmdb)}${which}&duration_ms=${Math.round(duration * 1000)}`;
}

/** The first usable opening in an answer. One without a start begins with the video. */
export function readIntro(answer: unknown, duration: number): Intro | undefined {
  const list = (answer as { intro?: unknown } | null)?.intro;
  if (!Array.isArray(list)) return undefined;
  return list
    .map((part) => ({ start: Number(part?.start_ms ?? 0) / 1000, end: Number(part?.end_ms) / 1000 }))
    .find(({ start, end }) => start >= 0 && end - start >= 5 && end < duration);
}

export async function findIntro(title: Title): Promise<Intro | undefined> {
  try {
    const response = await fetch(introUrl(title));
    return response.ok ? readIntro(await response.json(), title.duration) : undefined;
  } catch {
    // Offline, or the service is gone: there is just no button.
    return undefined;
  }
}
