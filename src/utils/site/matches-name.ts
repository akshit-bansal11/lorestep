const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Whether `name` contains `query`, ignoring case, accents and surrounding space. */
export function matchesName(name: string, query: string): boolean {
  return fold(name).includes(fold(query.trim()));
}
