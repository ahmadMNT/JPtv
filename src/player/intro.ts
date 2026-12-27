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
  return `https://api.theintrodb.org/v4/media?details=true&tmdb_id=${encodeURIComponent(tmdb)}${which}&duration_ms=${Math.round(duration * 1000)}`;
}

/**
 * Moves an opening that was measured on a copy of another length to where it should be in this one.
 * The database answers with the closest copy it has, which can be minutes longer or shorter.
 * ponytail: lengths alone can't tell where a shorter copy was cut, so this assumes the beginning (a recap or a logo),
 * by 30 seconds at most. A wrong guess shows the button too early, never too late. Comparing the sound would settle it.
 */
function fit({ start, end }: Intro, measured: number, duration: number): Intro {
  if (!(measured > 0)) return { start, end };
  const speed = duration / measured;
  // A film at 24 pictures a second that plays at 25, as on European TV: everything comes 4% sooner.
  const rate = speed > 0.95 && speed < 0.965 ? 23.976 / 25 : 1;
  const early = Math.min(Math.max(0, measured * rate - duration), 30, start * rate);
  return { start: start * rate - early, end: end * rate - early };
}

/** The first usable opening in an answer. One without a start begins with the video. */
export function readIntro(answer: unknown, duration: number): Intro | undefined {
  const { intro: list, group_duration_ms } = (answer ?? {}) as { intro?: unknown; group_duration_ms?: unknown };
  const measured = Number(group_duration_ms) / 1000;
  if (!Array.isArray(list)) return undefined;
  return list
    .map((part) => ({ start: Number(part?.start_ms ?? 0) / 1000, end: Number(part?.end_ms) / 1000 }))
    .map((intro) => fit(intro, measured, duration))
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
