export type Kind = 'live' | 'movie' | 'series';

export interface Item {
  id: string;
  kind: Kind;
  name: string;
  categoryId: string;
  image?: string;
  /** Stream address. Series have none: their episodes do. */
  url?: string;
  /** Second address for the same stream, tried when the first one fails. */
  altUrl?: string;
  number?: number;
  rating?: string;
  year?: string;
  genre?: string;
  plot?: string;
  backdrop?: string;
  /** Unix seconds, used to find the newest titles. */
  added?: number;
}

export interface Category {
  id: string;
  name: string;
}

export interface Catalog {
  categories: Category[];
  items: Item[];
}

export interface Episode {
  id: string;
  title: string;
  season: number;
  number: number;
  url: string;
  image?: string;
}

export interface Details {
  plot?: string;
  genre?: string;
  year?: string;
  rating?: string;
  duration?: string;
  backdrop?: string;
  image?: string;
  /** The id of a YouTube video. */
  trailer?: string;
  /** The title's number at themoviedb.org. */
  tmdb?: string;
  cast?: string;
  director?: string;
  country?: string;
  episodes?: Episode[];
}

/** One entry of a channel's program guide. Times are Unix seconds. */
export interface Program {
  title: string;
  start: number;
  end: number;
}

export type Source =
  | { id: string; type: 'm3u'; name: string; url: string }
  | { id: string; type: 'xtream'; name: string; server: string; username: string; password: string };
