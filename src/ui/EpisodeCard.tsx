/** An episode with its name below the picture, and the space that takes. */
import { t, episodeTitle } from '../i18n';
import type { TextSize } from '../player/subtitleStyle';
import type { SourceData } from '../store/data';
import type { Episode } from '../types';
import { Picture } from './Cards';
import { Focusable } from './Focusable';
import { PlayIcon } from './icons';
import { titleScale } from './sizes';
import type { Theme } from './theme';

/** The room for the words: the name in one line or more, in `cards` with the episode's number above it. */
export const episodeLabel = (look: Theme['look'], titleSize: TextSize, lines = 1) =>
  Math.ceil(((look === 'cards' ? 25 : 0) + 31 * lines) * titleScale(titleSize)) + 16;

/** An episode's name as its card shows it. */
export const episodeName = (episode: Episode, look: Theme['look']) =>
  look === 'cards' ? episodeTitle(episode.title) : `${episode.number}. ${episodeTitle(episode.title)}`;

export function EpisodeCard({ episode, title, fallbackImage, saved, look, titleSize, lines = 1, current, onClick }: {
  episode: Episode;
  /** The series. */
  title: string;
  fallbackImage?: string;
  saved: SourceData;
  look: Theme['look'];
  titleSize: TextSize;
  /** The name may take this many. */
  lines?: number;
  current?: boolean;
  onClick: () => void;
}) {
  const progress = saved.progress[episode.id];
  const label = episodeLabel(look, titleSize, lines);
  return (
    <Focusable class="episode-card" current={current} autoFocus={current} onClick={onClick}>
      <div class="card-image" style={{ bottom: `${label}px` }}>
        <Picture src={episode.image ?? fallbackImage} name={title} />
        {look === 'sheet' && <span class="play-mark"><PlayIcon /></span>}
        {progress && progress.duration > 0 && (
          <div class="progress"><i style={{ width: `${Math.min(100, (progress.position / progress.duration) * 100)}%` }} /></div>
        )}
      </div>
      <div class={lines > 1 ? 'episode-name whole' : 'episode-name'} style={{ height: `${label}px` }}>
        {look === 'cards' && <small>{t('episodeNumber', { n: episode.number })}</small>}
        <span>{episodeName(episode, look)}</span>
      </div>
    </Focusable>
  );
}
