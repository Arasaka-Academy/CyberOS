/** Preserve the server order and the identities already on screen across overlapping pages. */
export function appendNewItems<T extends { id: string }>(current: T[], incoming: T[]): T[] {
  const ids = new Set(current.map((item) => item.id));
  return [...current, ...incoming.filter((item) => !ids.has(item.id))];
}
