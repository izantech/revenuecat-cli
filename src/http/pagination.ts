import { RevenueCatList } from "./types";

export async function collectAllPages<T>(
  firstPath: string,
  fetchPage: (pathOrUrl: string) => Promise<RevenueCatList<T>>
): Promise<T[]> {
  const items: T[] = [];
  let nextPath: string | null = firstPath;

  while (nextPath) {
    const page = await fetchPage(nextPath);
    items.push(...page.items);
    nextPath = page.next_page ?? null;
  }

  return items;
}
