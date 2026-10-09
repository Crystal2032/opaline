import { useEffect, useSyncExternalStore } from "react";
import type { CoverSpec } from "@/music/types";
import { getCover, imageCover, loadCover, subscribeCovers } from "@/services/coverArt";

/** Artwork for a spec: the real image when there is one, otherwise generated (undefined until rendered). */
export function useCover(spec: CoverSpec) {
  const generated = useSyncExternalStore(subscribeCovers, () => getCover(spec.key));
  useEffect(() => {
    if (!spec.image && !getCover(spec.key)) void loadCover(spec);
    // The key fully identifies the spec.
  }, [spec.key]);
  return spec.image ? imageCover({ ...spec, image: spec.image }) : generated;
}
