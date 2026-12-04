/** Concatenates suggestion groups in order, dropping blanks and case-insensitive duplicates. */
export function mergeEmailSuggestions(
  ...groups: Array<Array<string | null | undefined>>
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const email of groups.flat()) {
    const trimmed = email?.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}
