import type {
  MusicAlbum, MusicArtist, MusicHome, MusicPage, MusicPlaylist, MusicPlaylistTrack, MusicQuery, MusicTrack
} from "@cyberos/shared";
import { musicRequest } from "../../lib/music-api.js";
import type { MusicLibraryView, MusicDetail } from "./MusicLibrarySkeleton.js";

export interface Content {
  albums: MusicAlbum[];
  artists: MusicArtist[];
  tracks: MusicTrack[];
  playlists: MusicPlaylist[];
  home: MusicHome | null;
  nextCursor: string | null;
  albumsNextCursor: string | null;
  tracksNextCursor: string | null;
  artistsNextCursor: string | null;
}
export const EMPTY: Content = {
  albums: [],
  artists: [],
  tracks: [],
  playlists: [],
  home: null,
  nextCursor: null,
  albumsNextCursor: null,
  tracksNextCursor: null,
  artistsNextCursor: null,
};

export const DEFAULT_FILTERS = {
  sourceId: "",
  year: "",
  genre: "",
  favorite: false,
  sort: "added" as NonNullable<MusicQuery["sort"]>,
};

export type MusicCollection = "albums" | "artists" | "tracks";
type MusicCategory = MusicCollection | "playlists";

export function musicQueryParams(search: string, filters: typeof DEFAULT_FILTERS, cursor?: string) {
  const params = new URLSearchParams({ limit: "50", sort: filters.sort });
  if (search.trim()) params.set("query", search.trim());
  if (filters.sourceId) params.set("sourceId", filters.sourceId);
  if (filters.year) params.set("year", filters.year);
  if (filters.genre.trim()) params.set("genre", filters.genre.trim());
  if (filters.favorite) params.set("favorite", "true");
  if (cursor) params.set("cursor", cursor);
  return params.toString();
}

export function isStaleMusicCursor(failure: unknown) {
  return failure instanceof Error && failure.message.includes("Invalid music cursor");
}

export function playableTrackIds(tracks: readonly Pick<MusicTrack, "id" | "missing">[]) {
  return tracks.filter((track) => !track.missing).map((track) => track.id);
}

export function groupByDisc<T extends Pick<MusicTrack, "discNumber">>(tracks: T[]) {
  const discs = new Map<number, T[]>();
  for (const track of tracks) {
    const disc = track.discNumber ?? 1;
    const group = discs.get(disc);
    if (group) group.push(track);
    else discs.set(disc, [track]);
  }
  return [...discs].sort(([first], [second]) => first - second);
}

function getMusicPage<K extends MusicCategory>(kind: K, params: string, signal: AbortSignal) {
  return musicRequest<MusicPage<Content[K][number]>>(`/${kind}?${params}`, "GET", undefined, signal);
}

async function getMusicDetail(detail: MusicDetail, signal: AbortSignal): Promise<Content> {
  const id = encodeURIComponent(detail.id);
  if (detail.kind === "album") {
    const { album, tracks } = await musicRequest<{ album: MusicAlbum; tracks: MusicTrack[] }>(
      `/albums/${id}`, "GET", undefined, signal
    );
    return { ...EMPTY, albums: [album], tracks };
  }
  if (detail.kind === "artist") {
    const { artist, ...items } = await musicRequest<{
      artist: MusicArtist;
      albums: MusicAlbum[];
      tracks: MusicTrack[];
      albumsNextCursor: string | null;
      tracksNextCursor: string | null;
    }>(`/artists/${id}`, "GET", undefined, signal);
    return { ...EMPTY, artists: [artist], ...items };
  }
  const { playlist, tracks } = await musicRequest<{ playlist: MusicPlaylist; tracks: MusicPlaylistTrack[] }>(
    `/playlists/${id}`, "GET", undefined, signal
  );
  return { ...EMPTY, playlists: [playlist], tracks };
}

/** A category uses one cursor. Search and artist details page each section independently. */
export async function getMusicContent(
  view: MusicLibraryView, detail: MusicDetail | null, params: string, signal: AbortSignal,
  previous?: Content, section?: MusicCollection
): Promise<Content> {
  if (section && previous) {
    const page = await getMusicPage(section, params, signal);
    return {
      ...previous,
      [section]: [...previous[section], ...page.items],
      [`${section}NextCursor`]: page.nextCursor
    };
  }
  if (detail) return getMusicDetail(detail, signal);
  if (view === "home") return { ...EMPTY, home: await musicRequest<MusicHome>("/home", "GET", undefined, signal) };
  if (view === "search") {
    const [albums, artists, tracks] = await Promise.all([
      getMusicPage("albums", params, signal),
      getMusicPage("artists", params, signal),
      getMusicPage("tracks", params, signal)
    ]);
    return {
      ...EMPTY,
      albums: albums.items, albumsNextCursor: albums.nextCursor,
      artists: artists.items, artistsNextCursor: artists.nextCursor,
      tracks: tracks.items, tracksNextCursor: tracks.nextCursor
    };
  }
  const page = await getMusicPage(view, params, signal);
  return { ...EMPTY, [view]: [...(previous?.[view] ?? []), ...page.items], nextCursor: page.nextCursor };
}
