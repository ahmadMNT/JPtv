/** Side menu in the player: pick a season, then an episode. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { t, episodeTitle } from '../i18n';
import { focusDefault } from '../nav/focus';
import { useImage } from '../platform/imageCache';
import type { TextSize } from '../player/subtitleStyle';
import type { SourceData } from '../store/data';
import type { Episode } from '../types';
import { Picture } from './Cards';
import { EpisodeCard, episodeLabel, episodeName } from './EpisodeCard';
import { Focusable } from './Focusable';
import { linesFor } from './lines';
import { Shelf } from './Shelf';
import { titleScale } from './sizes';
import type { Theme } from './theme';
import { VirtualGrid } from './VirtualGrid';

interface Props {
  title: string;
  /** The series poster, for episodes without a picture of their own. */
  fallbackImage?: string;
  episodes: Episode[];
  current: Episode;
  saved: SourceData;
  onPick: (episode: Episode) => void;
  onClose: () => void;
  /** Which edge of the screen it slides in from. */
  side: 'right' | 'left';
  /** What covers the whole player behind the list. */
  background: 'shadow' | 'blur';
  video: HTMLVideoElement | null;
  look: Theme['look'];
  titleSize: TextSize;
}

/**
 * A blurred copy of the paused picture. Some TVs won't hand the video's picture to the app;
 * the episode's artwork underneath then shows, blurred, instead.
 */
function Blur({ video, artwork }: { video: HTMLVideoElement | null; artwork?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const image = useImage(artwork);
  useEffect(() => {
    try {
      // A small copy is enough for something that is going to be blurred.
      canvas.current!.getContext('2d')!.drawImage(video!, 0, 0, 192, 108);
    } catch {
      // Nothing drawn: the artwork stays visible.
    }
  }, []);
  return (
    <>
      {image && <div class="blur-art" style={{ backgroundImage: `url("${image.replace(/"/g, '%22')}")` }} />}
      <canvas ref={canvas} class="blur-frame" width={192} height={108} />
      <div class="blur-tint" />
    </>
  );
}

/** The same choice as a strip above the progress bar: seasons on top, their episodes side by side. */
function EpisodeSheet({ title, fallbackImage, episodes, current, saved, onPick, onClose, look, titleSize }: Props) {
  const [season, setSeason] = useState(current.season);
  const root = useRef<HTMLDivElement>(null);
  const seasons = episodes.map((e) => e.season).filter((s, i, all) => all.indexOf(s) === i);
  useEffect(() => {
    const timer = setTimeout(() => focusDefault(root.current?.querySelector('[data-zone="panel-episodes"]')), 30);
    return () => clearTimeout(timer);
  }, []);
  const scale = titleScale(titleSize);
  const shown = useMemo(() => episodes.filter((e) => e.season === season), [episodes, season]);
  /** Names are shown whole, so all cards make room for the longest one. */
  const lines = useMemo(() => linesFor(shown.map((e) => episodeName(e, look)), 328, 24 * scale, 600), [shown, look, scale]);
  const seasonWidth = Math.round(40 + 136 * scale);
  return (
    <div ref={root} class="episode-layer sheet" data-modal
      onClick={(event: MouseEvent) => {
        event.stopPropagation();
        onClose();
      }}>
      <div class="episode-sheet" onClick={(event: MouseEvent) => event.stopPropagation()}>
        {/* With a single season there is nothing to choose. */}
        {seasons.length > 1 && <Shelf zone="panel-seasons" items={seasons} keyOf={String} startAt={String(season)}
          cellWidth={seasonWidth} cellHeight={Math.round(14 + 44 * scale)} gap={14} visible={Math.floor(1720 / (seasonWidth + 14))}
          render={(s) => (
            <Focusable class={s === season ? 'chip chosen' : 'chip'} current={s === season} onClick={() => setSeason(s)}>
              {t('season', { n: s })}
            </Focusable>
          )} />}
        <Shelf key={season} zone="panel-episodes" items={shown} keyOf={(e) => e.id} startAt={current.id}
          cellWidth={328} cellHeight={184 + episodeLabel(look, titleSize, lines)} gap={28} visible={5}
          render={(episode) => (
            <EpisodeCard episode={episode} title={title} fallbackImage={fallbackImage} saved={saved} look={look} titleSize={titleSize} lines={lines}
              current={episode.id === current.id} onClick={() => onPick(episode)} />
          )} />
      </div>
    </div>
  );
}

export function EpisodePanel(props: Props) {
  return props.look === 'sheet' ? <EpisodeSheet {...props} /> : <EpisodeList {...props} />;
}

function EpisodeList(props: Props) {
  const { title, fallbackImage, episodes, current, saved, onPick, onClose, side, background, video, look } = props;
  const cards = look === 'cards';
  const [season, setSeason] = useState(current.season);
  const [openedAt] = useState(() => Date.now());
  const seasons = episodes.map((e) => e.season).filter((s, i, all) => all.indexOf(s) === i);
  const shown = useMemo(() => episodes.filter((e) => e.season === season), [episodes, season]);
  /** Names are shown whole, so all rows are as tall as the longest one needs. The widths are what the row leaves for it. */
  const lines = useMemo(() => linesFor(shown.map((e) => episodeTitle(e.title)), cards ? 540 : 480, 26, cards ? 600 : 500), [shown, cards]);
  const rowHeight = cards ? Math.max(122, 46 + 34 * lines) : Math.max(128, 24 + 34 * lines);
  const gap = cards ? 10 : 14;
  const room = !cards ? 852 : seasons.length > 1 ? 570 : 680;

  return (
    // This layer covers the whole player; clicking it closes the menu.
    // data-modal keeps the remote's focus inside the menu while it is open.
    <div class={`episode-layer ${side} ${cards ? 'cards' : background}`} data-modal
      onClick={(event: MouseEvent) => {
        event.stopPropagation();
        onClose();
      }}>
    {background === 'blur' && !cards && <Blur video={video} artwork={current.image ?? fallbackImage} />}
    <div class="episode-panel" onClick={(event: MouseEvent) => event.stopPropagation()}>
      {!cards && <h2>{title}</h2>}
      {seasons.length > 1 && <div class="panel-seasons" data-zone="panel-seasons">
        {seasons.map((s) => (
          <Focusable key={s} class={s === season ? 'chip chosen' : 'chip'} current={s === season} onClick={() => setSeason(s)}>
            {t('season', { n: s })}
          </Focusable>
        ))}
      </div>}
      <VirtualGrid
        key={season}
        zone="panel-episodes"
        items={shown}
        keyOf={(e) => e.id}
        columns={1}
        cellWidth={cards ? 800 : 820}
        cellHeight={rowHeight}
        gapY={gap}
        rows={Math.floor((room + gap) / (rowHeight + gap))}
        height={room}
        // Opens with the episode that is playing in view and selected.
        focusRequest={season === current.season ? { key: current.id, at: openedAt } : null}
        render={(episode) => {
          const progress = saved.progress[episode.id];
          const playing = episode.id === current.id;
          return (
            <Focusable class={playing ? 'episode-row chosen' : 'episode-row'} current={playing} autoFocus={playing}
              onClick={() => onPick(episode)}>
              <div class="episode-image">
                <Picture src={episode.image ?? fallbackImage} name={title} />
                {progress && progress.duration > 0 && (
                  <div class="progress"><i style={{ width: `${Math.min(100, (progress.position / progress.duration) * 100)}%` }} /></div>
                )}
              </div>
              {cards ? (
                <div class="episode-words">
                  <small>{t('episodeNumber', { n: episode.number })}{playing ? ` · ${t('nowPlaying')}` : ''}</small>
                  <span>{episodeTitle(episode.title)}</span>
                </div>
              ) : (
                <>
                  <b>{episode.number}</b>
                  <span>{episodeTitle(episode.title)}</span>
                  {playing && <small>▶</small>}
                </>
              )}
            </Focusable>
          );
        }}
      />
    </div>
    </div>
  );
}
