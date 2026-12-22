/** What a chip's "Group by …" switch splits the list by. */
export type ScreenGroupingKind = "year" | "phase" | "platform" | "studio";

export interface ScreenGrouping {
  kind: ScreenGroupingKind;
  /** The switch's label. */
  label: string;
  defaultOn: boolean;
}

interface ScreenChipBase {
  id: string;
  label: string;
  /** Entries the chip shows besides its continuities. */
  entryIds?: readonly string[];
}

/** One filter chip on a combined order page (Marvel, DC). A chip that mixes continuities must group. */
export type ScreenChip = ScreenChipBase &
  (
    | {
        /** Continuities the chip shows; null shows every one. */
        continuities: null | readonly [string, string, ...string[]];
        grouping: ScreenGrouping;
      }
    | { continuities: readonly [string]; grouping?: ScreenGrouping }
  );

/** A named set of releases (an MCU phase, a DCU chapter), entry ids in release order. */
export interface ScreenEra {
  title: string;
  entryIds: readonly string[];
}

/** The official eras of one continuity, as far as its studio has announced them. */
export interface ScreenEraSet {
  continuity: string;
  /** Section for titles with no official era. */
  noneTitle: string;
  eras: readonly ScreenEra[];
  /** Titles the source lists under no era. */
  none: readonly string[];
}
