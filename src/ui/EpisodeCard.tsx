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

/** The room for the words: one line, or in `cards` the episode's number above its name. */
export const episodeLabel = (look: Theme['look'], titleSize: TextSize) =>
  Math.ceil((look === 'cards' ? 56 : 31) * titleScale(titleSize)) + 16;

export function EpisodeCard({ episode, title, fallbackImage, saved, look, titleSize, current, onClick }: {
  episode: Episode;
  /** The series. */
  title: string;
  fallbackImage?: string;
  saved: SourceData;
  look: Theme['look'];
  titleSize: TextSize;
  current?: boolean;
  onClick: () => void;
}) {
  const progress = saved.progress[episode.id];
  const name = episodeTitle(episode.title);
  return (
    <Focusable class="episode-card" current={current} autoFocus={current} onClick={onClick}>
      <div class="card-image" style={{ bottom: `${episodeLabel(look, titleSize)}px` }}>
        <Picture src={episode.image ?? fallbackImage} name={title} />
        {look === 'sheet' && <span class="play-mark"><PlayIcon /></span>}
        {progress && progress.duration > 0 && (
          <div class="progress"><i style={{ width: `${Math.min(100, (progress.position / progress.duration) * 100)}%` }} /></div>
        )}
      </div>
      <div class="episode-name" style={{ height: `${episodeLabel(look, titleSize)}px` }}>
        {look === 'cards' && <small>{t('episodeNumber', { n: episode.number })}</small>}
        <span>{look === 'cards' ? name : `${episode.number}. ${name}`}</span>
      </div>
    </Focusable>
  );
}
