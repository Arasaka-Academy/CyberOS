import type { VideoQuery } from "@cyberos/shared";

export type VideoView = "home" | "movie" | "series" | "collections" | "watchlist";
export type VideoFilters = {
  [Key in "sourceId" | "year" | "genre" | "sort" | "favorite" | "watched"]: VideoQuery[Key];
};
export const DEFAULT_FILTERS: VideoFilters = {
  sourceId: undefined,
  year: undefined,
  genre: undefined,
  sort: "title",
  favorite: undefined,
  watched: undefined,
};

export function videoQueryWithFilters(query: VideoQuery, filters: VideoFilters): VideoQuery {
  const {
    sourceId: _source,
    year: _year,
    genre: _genre,
    sort: _sort,
    favorite: _favorite,
    watched: _watched,
    ...scope
  } = query;
  return {
    ...scope,
    sort: filters.sort ?? "title",
    ...(filters.sourceId ? { sourceId: filters.sourceId } : {}),
    ...(filters.year !== undefined ? { year: filters.year } : {}),
    ...(filters.genre ? { genre: filters.genre } : {}),
    ...(filters.favorite ? { favorite: true } : {}),
    ...(filters.watched !== undefined ? { watched: filters.watched } : {}),
  };
}

export function videoPageQuery(view: VideoView, query: VideoQuery, cursor?: string): VideoQuery {
  return {
    ...query,
    ...(view === "movie" || view === "series" ? { kind: view } : {}),
    ...(view === "watchlist" ? { watchlist: true } : {}),
    ...(cursor ? { cursor } : {}),
    limit: 40
  };
}

export function videoListMode(view: VideoView, query: VideoQuery) {
  const searching =
    !!query.query ||
    !!query.favorite ||
    !!query.year ||
    !!query.genre ||
    !!query.sourceId ||
    query.watched !== undefined ||
    (query.sort !== undefined && query.sort !== "title");
  return (view !== "home" && view !== "collections") ||
    searching ||
    !!query.collectionId;
}

interface VideoFiles<File extends { id: string }> {
  files: File[];
  seasons: Array<{ seasonNumber: number; episodes: Array<{ files: File[] }> }>;
}

export function videoFiles<File extends { id: string }>(detail: VideoFiles<File>) {
  return [...detail.files, ...detail.seasons.flatMap(season => season.episodes.flatMap(episode => episode.files))];
}

export function videoSelection(
  detail: VideoFiles<{ id: string }> & { nextFileId: string | null; progress: { fileId: string } | null },
  preferred?: string
) {
  const files = videoFiles(detail);
  const fileId = preferred ?? detail.nextFileId ?? detail.progress?.fileId;
  const season = detail.seasons.find((item) =>
    item.episodes.some((episode) => episode.files.some((file) => file.id === fileId))
  );
  return {
    selected: files.find((file) => file.id === fileId)?.id ?? files[0]?.id ?? "",
    season: season?.seasonNumber ?? detail.seasons[0]?.seasonNumber ?? null
  };
}
