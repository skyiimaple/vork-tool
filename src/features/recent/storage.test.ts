import { beforeEach, describe, expect, it } from 'vitest'
import { pushRecent, readRecent, writeRecent } from './storage'

describe('recent tools storage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('deduplicates, caps to 6 items, and filters invalid slugs', () => {
    const valid = new Set(['json', 'base64', 'url', 'jwt', 'hash', 'uuid', 'cron'])
    let list: string[] = []
    for (const slug of ['json', 'base64', 'url', 'jwt', 'hash', 'uuid', 'cron', 'base64']) {
      list = pushRecent(list, slug)
    }
    expect(list).toEqual(['base64', 'cron', 'uuid', 'hash', 'jwt', 'url'])

    writeRecent([...list, 'unknown-tool'])
    expect(readRecent(valid)).toEqual(['base64', 'cron', 'uuid', 'hash', 'jwt', 'url'])
  })

  it('returns empty list on malformed storage payload', () => {
    localStorage.setItem('vork-tool:recent', '{broken')
    expect(readRecent(new Set(['json']))).toEqual([])
  })
})
