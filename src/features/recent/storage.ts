const KEY = 'vork-tool:recent'
const MAX_RECENT = 6

export function readRecent(validSlugs: Set<string>): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    if (!Array.isArray(value)) return []
    return [
      ...new Set(
        value.filter((slug): slug is string => typeof slug === 'string' && validSlugs.has(slug)),
      ),
    ].slice(0, MAX_RECENT)
  } catch {
    return []
  }
}

export function pushRecent(current: readonly string[], slug: string): string[] {
  return [slug, ...current.filter((item) => item !== slug)].slice(0, MAX_RECENT)
}

export function writeRecent(slugs: readonly string[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(slugs.slice(0, MAX_RECENT)))
  } catch {
    // Ignore storage quota errors in restricted browsing modes.
  }
}
