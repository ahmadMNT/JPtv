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
 * Fits times that were measured on a copy of another length to this one; undefined when the copies differ too much.
 * The database answers with the closest copy it has, which can be minutes longer or shorter, and doesn't say so.
 * ponytail: assumes a shorter copy lost its beginning (a recap or a logo), as the lengths alone can't tell.
 * When it lost its end instead, the button comes that much too early. Comparing the sound would settle it.
 */
function fitter(measured: number, duration: number): ((time: number) => number) | undefined {
  if (!(measured > 0)) return (time) => time;
  const speed = duration / measured;
  // A film at 24 pictures a second that plays at 25, as on European TV: everything comes 4% sooner.
  if (speed > 0.957 && speed < 0.962) return (time) => time * speed;
  const missing = measured - duration;
  if (Math.abs(missing) > 30) return undefined;
  return (time) => Math.max(0, time - Math.max(0, missing));
}

/** The first usable opening in an answer. One without a start begins with the video. */
export function readIntro(answer: unknown, duration: number): Intro | undefined {
  const list = (answer as { intro?: unknown } | null)?.intro;
  const fit = fitter(Number((answer as { group_duration_ms?: unknown } | null)?.group_duration_ms) / 1000, duration);
  if (!Array.isArray(list) || !fit) return undefined;
  return list
    .map((part) => ({ start: fit(Number(part?.start_ms ?? 0) / 1000), end: fit(Number(part?.end_ms) / 1000) }))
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
