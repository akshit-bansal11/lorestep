/** One filter chip on a combined order page (Marvel, DC). */
export interface ScreenChip {
  id: string;
  label: string;
  /** Continuities the chip shows; null shows every one. Ignored by the recommended chip. */
  continuities: readonly string[] | null;
}
