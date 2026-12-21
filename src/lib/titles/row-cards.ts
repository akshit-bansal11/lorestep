import { COLLAGE_MAX } from "@/constants/titles/titles";
import { getPosters } from "@/lib/titles/title-details";
import type { TitleCardInfo, TitleRef, TitleRowCard } from "@/types/titles/title";
import { refKey } from "@/utils/titles/ref-query";

const isRef = (ref: TitleRef | null): ref is TitleRef => ref !== null;

/** Each row's card inputs plus its poster, keyed by row id. A failed lookup leaves `poster` null. */
export async function toRowCards(
  infos: Readonly<Record<string, TitleCardInfo>>,
): Promise<Record<string, TitleRowCard>> {
  const posters = await getPosters(
    Object.values(infos)
      .map((info) => info.ref)
      .filter(isRef),
  );
  return Object.fromEntries(
    Object.entries(infos).map(([id, info]) => [
      id,
      { info, poster: info.ref === null ? null : (posters.get(refKey(info.ref)) ?? null) },
    ]),
  );
}

/**
 * Up to four posters per franchise card, in the franchise's own order. One lookup covers every
 * card; a franchise with nothing resolved gets an empty list and its card renders as before.
 */
export async function toCollages(
  franchises: readonly (readonly (TitleRef | null)[])[],
): Promise<string[][]> {
  const picks = franchises.map((refs) => refs.filter(isRef).slice(0, COLLAGE_MAX));
  const posters = await getPosters(picks.flat());
  return picks.map((refs) =>
    refs.flatMap((ref) => {
      const url = posters.get(refKey(ref));
      return url === undefined ? [] : [url];
    }),
  );
}
