/** One movie or series: description, favorite button and, for series, the episodes. */
import { useRef, useState } from 'preact/hooks';
import { t } from '../i18n';
import { openYoutube } from '../platform/device';
import { useRouter } from '../router';
import { isFavorite, resumePosition, seriesResume } from '../store/data';
import { addLatest, getData, sourceData, useData } from '../store/store';
import type { Episode, Item } from '../types';
import { formatTime } from '../player/time';
import { Picture, favorite } from '../ui/Cards';
import { Backdrop, Info, activeLibrary, useAsync, useAutoFocus } from '../ui/common';
import { Focusable } from '../ui/Focusable';
import { EpisodeCard, episodeLabel } from '../ui/EpisodeCard';
import { HeartIcon, PlayIcon, TrailerIcon } from '../ui/icons';
import { titleScale } from '../ui/sizes';
import { themeOf } from '../ui/theme';
import { toast } from '../ui/toast';
import { VirtualGrid } from '../ui/VirtualGrid';

export function Details({ item, active }: { item: Item; active: boolean }) {
  const router = useRouter();
  const app = useData();
  const saved = sourceData(app);
  const { look } = themeOf(app.theme);
  const details = useAsync(() => activeLibrary().details(item), [item.id]);
  const [chosenSeason, setSeason] = useState<number>();
  const screen = useRef<HTMLDivElement>(null);
  const series = item.kind === 'series';
  useAutoFocus(screen, active, !series || !details.loading);

  const episodes = details.data?.episodes ?? [];
  const seasons = episodes.map((e) => e.season).filter((s, i, all) => all.indexOf(s) === i);
  /** With a single season there is nothing to choose. */
  const severalSeasons = seasons.length > 1;
  const left = series ? seriesResume(saved, item.id, episodes) : null;
  const next = left?.episode ?? episodes[0];
  const season = chosenSeason ?? next?.season ?? 1;
  const resume = resumePosition(saved, item.id);

  const play = (episode?: Episode) => {
    addLatest(item);
    router.push(episode ? { name: 'player', item, episode, episodes } : { name: 'player', item });
  };
  const favoriteNow = isFavorite(saved, item);
  const trailer = details.data?.trailer;
  const inSeason = episodes.filter((e) => e.season === season);
  const label = episodeLabel(look, app.titleSize);
  const credits = ([['cast', details.data?.cast], ['director', details.data?.director], ['country', details.data?.country]] as const)
    .filter(([, value]) => value);

  const seasonChip = (s: number) => (
    <Focusable key={s} class={s === season ? 'chip chosen' : 'chip'} current={s === season} onClick={() => setSeason(s)}>
      {t('season', { n: s })}
    </Focusable>
  );
  const named = (episode: Episode) => (
    <EpisodeCard episode={episode} title={item.name} fallbackImage={item.image} saved={saved} look={look} titleSize={app.titleSize}
      onClick={() => play(episode)} />
  );

  return (
    // A theme can give the picture more room on a movie's page: a series has its episodes below.
    <div ref={screen} class={series ? 'series' : 'film'}>
      <Backdrop item={item} details={details.data} />
      <div class="details-hero">
        {/* A series makes room for two rows of episodes below. */}
        <Info item={item} details={details.data} small={series} />
        <div class="actions" data-zone="actions">
          {!series && (
            <Focusable class="btn" autoFocus onClick={() => play()}>
              <PlayIcon />{resume ? t('resumeAt', { time: formatTime(resume) }) : t('watchNow')}
            </Focusable>
          )}
          {series && next && (
            <Focusable class="btn" autoFocus onClick={() => play(next)}>
              <PlayIcon />{t(left ? 'resumeEpisode' : 'playEpisode', { season: next.season, episode: next.number })}
              {left && left.position ? ` · ${formatTime(left.position)}` : ''}
            </Focusable>
          )}
          {trailer && (
            <Focusable class="btn" onClick={() => openYoutube(getData().language, () => toast(t('youtubeFailed')), trailer)}>
              <TrailerIcon />{t('trailer')}
            </Focusable>
          )}
          <Focusable class={look === 'cards' ? 'btn' : 'btn icon-only'} autoFocus={series && !next} onClick={() => favorite(item, favoriteNow)}>
            <HeartIcon filled={favoriteNow} />
            {look === 'cards' && t(favoriteNow ? 'removeFavorite' : 'addFavorite')}
          </Focusable>
        </div>
      </div>

      {look === 'cards' && !series && credits.length > 0 && (
        <div class="credits">
          {credits.map(([word, value]) => <div key={word}><h3>{t(word)}</h3><p>{value}</p></div>)}
        </div>
      )}

      {series && (
        <div class="episodes">
          {details.loading ? <p class="empty">{t('loadingEpisodes')}</p>
          : details.error ? (
            <div class="actions"><Focusable class="btn" onClick={details.retry}>{t('episodesFailed')}</Focusable></div>
          ) : !episodes.length ? <p class="empty">{t('noEpisodes')}</p>
          : look === 'sheet' ? (
            <>
              <h2 class="episodes-title"><span>{t('episodesTitle')}</span></h2>
              {severalSeasons && <div class="season-column" data-column>
                <VirtualGrid zone="seasons" items={seasons} keyOf={String} startAt={String(season)} columns={1} rows={titleScale(app.titleSize) > 1.2 ? 5 : 6}
                  cellWidth={262} cellHeight={Math.round(16 + 48 * titleScale(app.titleSize))} gapY={12} render={seasonChip} />
              </div>}
              <div class={severalSeasons ? 'episode-grid' : 'episode-grid alone'} data-column>
                <VirtualGrid key={season} zone="episodes" items={inSeason} keyOf={(e) => e.id} startAt={next?.id} columns={severalSeasons ? 3 : 4} rows={2}
                  cellWidth={severalSeasons ? 428 : 400} cellHeight={Math.min(164 + label, 218)} gapX={39} gapY={20} render={named} />
              </div>
            </>
          ) : look === 'cards' ? (
            <>
              {severalSeasons && <div class="seasons" data-zone="seasons">{seasons.map(seasonChip)}</div>}
              <VirtualGrid key={season} zone="episodes" items={inSeason} keyOf={(e) => e.id} startAt={next?.id} columns={5} rows={1}
                cellWidth={314} cellHeight={178 + label} height={178 + label} gapX={26} render={named} />
            </>
          ) : (
            <>
              {severalSeasons && <div class="seasons" data-zone="seasons">{seasons.map(seasonChip)}</div>}
              <VirtualGrid
                key={season}
                zone="episodes"
                items={inSeason}
                keyOf={(e) => e.id}
                columns={5}
                cellWidth={324}
                cellHeight={184}
                rows={2}
                height={392}
                render={(episode) => {
                  const p = saved.progress[episode.id];
                  return (
                    <Focusable class="card wide" onClick={() => play(episode)}>
                      <Picture src={episode.image ?? item.image} name={item.name} />
                      <span class="card-name"><span>{episode.number}. {episode.title}</span></span>
                      {p && p.duration > 0 && (
                        <div class="progress"><i style={{ width: `${Math.min(100, (p.position / p.duration) * 100)}%` }} /></div>
                      )}
                    </Focusable>
                  );
                }}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}
