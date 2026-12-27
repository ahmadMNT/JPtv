import { describe, expect, it, vi } from 'vitest';
import webtab from '../mobile/shared/src/commonMain/composeResources/files/webtab.js?raw';
import { introUrl, pickShow, readIntro, searchNames } from '../src/player/intro';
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
    expect((await details({ tmdb_id: '', tmdb: '1396' })).tmdb).toBe('1396');
    expect((await details({ tmdb_id: '0', tmdb: 1396 })).tmdb).toBe('1396');
  });

  it('asks for an episode by its season and number, for a movie by its length', () => {
    expect(introUrl({ tmdb: '1396', season: 1, episode: 2, duration: 2880 })).toMatch(/tmdb_id=1396&season=1&episode=2&duration_ms=2880000$/);
    expect(introUrl({ tmdb: '27205', duration: 8880.4 })).toMatch(/tmdb_id=27205&duration_ms=8880400$/);
  });

  it('searches a series by its name without the provider\'s tags', () => {
    expect(searchNames('EN - Friends (1994) [4K]')).toEqual(['EN - Friends', 'Friends']);
    expect(searchNames('|AR| Bab Al-Hara')).toEqual(['Bab Al-Hara']);
    expect(searchNames('NCIS: Los Angeles')[0]).toBe('NCIS: Los Angeles');
    expect(searchNames('Breaking Bad UHD')).toEqual(['Breaking Bad']);
  });

  it('picks a show only when it is sure which one', () => {
    const show = (name: string, year: number, thetvdb: number | null) => ({ show: { name, premiered: `${year}-01-01`, externals: { thetvdb } } });
    const friends = [show('Friends', 1994, 1), show('Friends', 2002, 2), show('Friends', 1979, 3)];
    expect(pickShow(friends, 'Friends', '1994')).toBe('1');
    expect(pickShow(friends, 'Friends', '1995')).toBe('1');
    expect(pickShow(friends, 'Friends')).toBeUndefined();
    expect(pickShow(friends, 'Friends', '2015')).toBeUndefined();
    expect(pickShow([show('Kuruluş: Osman', 2019, 4)], 'Kurulus Osman')).toBe('4');
    // The year of its newest season.
    expect(pickShow([show('Breaking Bad', 2008, 5), show('Talking Bad', 2013, 6)], 'Breaking Bad', '2013')).toBe('5');
    expect(pickShow([show('La Casa de Papel', 2017, 7), show('Berlin', 2023, 8)], 'Money Heist', '2017')).toBe('7');
    expect(pickShow([show('Something Else', 2017, 9)], 'Money Heist')).toBeUndefined();
    expect(pickShow([show('Dark', 2017, null)], 'Dark', '2017')).toBeUndefined();
    expect(pickShow({}, 'Dark')).toBeUndefined();
  });

  it('uses an intro only when it makes sense', () => {
    expect(readIntro({ intro: [{ start_ms: 314499, end_ms: 331126 }] }, 2880)).toEqual({ start: 314.499, end: 331.126 });
    expect(readIntro({ intro: [{ start_ms: null, end_ms: 38000 }] }, 8880)).toEqual({ start: 0, end: 38 });
    for (const answer of [null, {}, { intro: [] }, { intro: [{ start_ms: null, end_ms: null }] }, { intro: [{ start_ms: 0, end_ms: 9000000 }] }]) {
      expect(readIntro(answer, 2880)).toBeUndefined();
    }
  });
});
