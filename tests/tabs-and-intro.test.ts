import { describe, expect, it, vi } from 'vitest';
import webtab from '../mobile/shared/src/commonMain/composeResources/files/webtab.js?raw';
import { introUrl, readIntro } from '../src/player/intro';
import { openTab, type Entry, type Route } from '../src/router';
import { loadDetails } from '../src/sources/xtream';
import { customTabs, webAddress } from '../src/store/data';

const stack = (...routes: Route[]): Entry[] => routes.map((route, id) => ({ id, route }));
const names = (entries: Entry[]) => entries.map((e) => e.route.name);

describe('the menu', () => {
  const home: Route = { name: 'home' };
  const movies: Route = { name: 'browse', kind: 'movie' };
  const details: Route = { name: 'details', item: { id: '1', kind: 'movie', name: 'A', categoryId: '1' } };
  const search: Route = { name: 'search', kind: 'movie' };
  const next = (route: Route): Entry => ({ id: 99, route });

  it('opens Search over what was there, so Back returns to it', () => {
    expect(names(openTab(stack(home, movies), next(search)))).toEqual(['home', 'browse', 'search']);
    expect(names(openTab(stack(home, movies, details), next(search)))).toEqual(['home', 'browse', 'details', 'search']);
  });

  it('goes back to a search that is already open instead of piling up', () => {
    const open = stack(home, movies, search, details);
    expect(openTab(open, next(search))).toEqual(open.slice(0, 3));
  });

  it('replaces what was open with any other section', () => {
    expect(names(openTab(stack(home, movies, search), next({ name: 'favorites' })))).toEqual(['home', 'favorites']);
    expect(names(openTab(stack(home, movies), next(home)))).toEqual(['home']);
  });
});

describe('tabs the viewer adds', () => {
  it('takes addresses the way people type them', () => {
    expect(webAddress(' example.com ')).toBe('https://example.com/');
    expect(webAddress('http://example.com/films?a=1')).toBe('http://example.com/films?a=1');
    expect(webAddress('192.168.1.5:8096/web')).toBe('http://192.168.1.5:8096/web');
    expect(webAddress('localhost:3000')).toBe('http://localhost:3000/');
  });

  it('refuses anything that is not a website', () => {
    for (const typed of ['', 'films', 'my films.com', 'javascript:alert(1)', 'file:///etc/passwd', 'data:text/html,x']) {
      expect(webAddress(typed), typed).toBeUndefined();
    }
  });

  it('drops saved tabs that cannot be opened', () => {
    const good = { name: 'A', url: 'https://a.com/' };
    expect(customTabs([good, { name: 'B', url: 'javascript:1' }, { url: 'https://c.com' }, null])).toEqual([good]);
    expect(customTabs(undefined)).toEqual([]);
  });

  /** Runs the script in a made-up page. */
  const open = (hostname: string, protocol = 'https:') => {
    const fetched = vi.fn(async () => 'answer');
    const window: any = { addEventListener: () => {}, fetch: fetched };
    window.top = window;
    const document = { body: null, addEventListener: () => {}, querySelectorAll: () => [] };
    const source = webtab.replace('/* AD_HOSTS */', "'doubleclick.net'");
    new Function('window', 'location', 'document', 'navigator', 'history', source)(
      window, { hostname, protocol, href: `${protocol}//${hostname}/` }, document, { userAgent: 'Web0S', language: 'en' }, { length: 3 });
    return { window, fetched };
  };

  it('keeps ad servers out and lets the rest through', async () => {
    const { window, fetched } = open('films.example');
    expect(window.jptvPage.isAd('https://ad.doubleclick.net/x.js')).toBe(true);
    expect(window.jptvPage.isAd('https://notdoubleclick.net/')).toBe(false);
    expect(window.jptvPage.isAd('/local.js')).toBe(false);
    await expect(window.fetch('https://doubleclick.net/ad')).rejects.toThrow();
    await expect(window.fetch('/films.json')).resolves.toBe('answer');
    expect(fetched).toHaveBeenCalledTimes(1);
    expect(window.open('https://popup.example')).toBeNull();
  });

  it('knows ads that change their name by how they look', () => {
    const { looksLikeAd } = open('jet.films.example').window.jptvPage;
    for (const ad of ['https://ju.pipeagepory.cfd/cx/Fln', '//a.example.net/ab/12/ef/0123456789abcdef0123456789abcdef.js']) {
      expect(looksLikeAd(ad), ad).toBe(true);
    }
    for (const fine of ['https://films.example/watch/137208', 'https://www.wikipedia.org/wiki/Film', 'https://vimeo.com/76979871', '/episodes/12/']) {
      expect(looksLikeAd(fine), fine).toBe(false);
    }
  });

  it('leaves the app itself, YouTube and its sign-in alone', () => {
    expect(open('', 'file:').window.jptvPage).toBeUndefined();
    expect(open('www.youtube.com').window.jptvPage).toBeUndefined();
    expect(open('accounts.google.com').window.jptvPage).toBeUndefined();
  });
});

describe('trailers and intros', () => {
  const details = (info: object) =>
    loadDetails({ server: 'http://x', username: 'u', password: 'p' }, { id: '1', kind: 'movie', name: 'A', categoryId: '1' }, async () => ({ info }));

  it('reads a trailer whether it is an id or a link', async () => {
    const id = 'aqz-KE-bpKQ';
    for (const sent of [id, `https://www.youtube.com/watch?v=${id}&t=3`, `https://youtu.be/${id}`, `https://www.youtube.com/embed/${id}`]) {
      expect((await details({ youtube_trailer: sent })).trailer, sent).toBe(id);
    }
    for (const sent of ['', null, 'https://vimeo.com/12345678901']) expect((await details({ youtube_trailer: sent })).trailer).toBeUndefined();
  });

  it('reads the TMDB number as text or as a number', async () => {
    expect((await details({ tmdb_id: 27205 })).tmdb).toBe('27205');
    expect((await details({ tmdb: '1396' })).tmdb).toBe('1396');
    expect((await details({ tmdb_id: '' })).tmdb).toBeUndefined();
  });

  it('asks for an episode by its season and number, for a movie by its length', () => {
    expect(introUrl({ tmdb: '1396', season: 1, episode: 2, duration: 2880 })).toMatch(/tmdb_id=1396&season=1&episode=2&duration_ms=2880000$/);
    expect(introUrl({ tmdb: '27205', duration: 8880.4 })).toMatch(/tmdb_id=27205&duration_ms=8880400$/);
  });

  it('fits an intro to a copy of another length', () => {
    const read = (duration: number, start = 300) =>
      readIntro({ group_duration_ms: 2900000, intro: [{ start_ms: start * 1000, end_ms: (start + 30) * 1000 }] }, duration);
    expect(read(2900)).toEqual({ start: 300, end: 330 });
    expect(read(2885)).toEqual({ start: 285, end: 315 });
    expect(read(2910)).toEqual({ start: 300, end: 330 });
    // European speed.
    expect(read(2781)!.start).toBeCloseTo(287.5, 1);
    // However different the copies are, a known intro keeps its button and its length.
    expect(read(2700)).toEqual({ start: 270, end: 300 });
    expect(read(3100)).toEqual({ start: 300, end: 330 });
    expect(read(2700, 0)).toEqual({ start: 0, end: 30 });
    expect(read(2700, 6)).toEqual({ start: 0, end: 30 });
  });

  it('uses an intro only when it makes sense', () => {
    expect(readIntro({ intro: [{ start_ms: 314499, end_ms: 331126 }] }, 2880)).toEqual({ start: 314.499, end: 331.126 });
    expect(readIntro({ intro: [{ start_ms: null, end_ms: 38000 }] }, 8880)).toEqual({ start: 0, end: 38 });
    for (const answer of [null, {}, { intro: [] }, { intro: [{ start_ms: null, end_ms: null }] }, { intro: [{ start_ms: 0, end_ms: 9000000 }] }]) {
      expect(readIntro(answer, 2880)).toBeUndefined();
    }
  });
});
