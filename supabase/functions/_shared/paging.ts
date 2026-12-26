/**
 * Read every row of a query in pages. PostgREST returns at most 1,000 rows per
 * request, so a single `.limit(5000)` silently stops at 1,000.
 *
 * `fetchPage(from, to)` gets the inclusive row range (pass it to `.range()`),
 * and must use a stable order. Stops at the first short page, or at `max` rows.
 */
export async function fetchAllPages<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
  { pageSize = 1000, max = 20_000 }: { pageSize?: number; max?: number } = {},
): Promise<T[]> {
  const rows: T[] = [];
  while (rows.length < max) {
    const from = rows.length;
    const size = Math.min(pageSize, max - from);
    const { data, error } = await fetchPage(from, from + size - 1);
    if (error) throw error;
    const page = data ?? [];
    rows.push(...page);
    if (page.length < size) break;
  }
  return rows;
}
