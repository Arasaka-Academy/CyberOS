import { useState, type ReactNode } from "react";

/** A new artwork URL gets a fresh attempt, independent of the previous image. */
export function MediaArtwork({ src, fallback }: { src: string | undefined; fallback: ReactNode }) {
  return src ? <ArtworkImage key={src} src={src} fallback={fallback} /> : fallback;
}

function ArtworkImage({ src, fallback }: { src: string; fallback: ReactNode }) {
  const [failed, setFailed] = useState(false);
  return failed ? fallback : <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} />;
}
