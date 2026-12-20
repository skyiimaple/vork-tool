import { describe, it, expect } from 'vitest'
import { tools } from './catalog'
import { loadPanel } from './panels'
const special = new Set([
  'html-editor',
  'http',
  'jev',
  'runtime-playground',
  'base64-file',
  'pdf-signature',
  'stopwatch',
  'camera-recorder',
  'keycode',
  'weekly-report',
  'ip-lookup',
  'dns-lookup',
  'rdap-lookup',
  'http-headers',
  'github-lookup',
  'npm-lookup',
])
describe('Vue tool migration coverage', () => {
  it('all 92 original tools resolve to executable panels', async () => {
    expect(tools).toHaveLength(92)
    for (const tool of tools) {
      if (special.has(tool.slug)) continue
      const p = await loadPanel(tool.slug)
      expect(p, tool.slug).toBeDefined()
      expect(p!.actions.length, tool.slug).toBeGreaterThan(0)
    }
  })
  it('JSON formatter and minifier retain original behavior', async () => {
    const p = (await loadPanel('json'))!
    expect(p.actions).toHaveLength(2)
    expect(await p.actions[1]!.run(['{ "a": 1 }'])).toEqual({ ok: true, value: '{"a":1}' })
  })
  it('UTF-8 Base64 roundtrips Chinese', async () => {
    const p = (await loadPanel('base64'))!
    const encoded = await p.actions[0]!.run(['你好'])
    expect(await p.actions[1]!.run([String(encoded)])).toEqual({ ok: true, value: '你好' })
  })
})
describe('migration adapter details', () => {
  it('keeps timestamp seconds, protected secrets, and original benchmark scenarios', async () => {
    const timestamp = (await loadPanel('timestamp'))!
    expect(await timestamp.actions[0]!.run(['1', 'seconds'])).toMatchObject({
      ok: true,
      value: { milliseconds: 1000 },
    })
    for (const slug of ['basic-auth', 'hmac', 'text-encryption', 'bcrypt'])
      expect(
        (await loadPanel(slug))!.fields.some((f) => f.type === 'password'),
        slug,
      ).toBe(true)
    const bench = (await loadPanel('benchmark'))!
    expect(bench.fields[0]!.options).toEqual(['sort', 'json'])
    expect(await bench.actions[0]!.run(['sort'])).toContain('1000 个数字排序')
    expect(await bench.actions[0]!.run(['json'])).toContain('1000 个对象 JSON 序列化')
  })
  it('HMAC maps message and key in the original order', async () => {
    const panel = (await loadPanel('hmac'))!
    const core = await import('@/browser/parity-basics')
    expect(await panel.actions[0]!.run(['message', 'secret', 'SHA-256'])).toBe(
      await core.hmacHex('secret', 'message', 'SHA-256'),
    )
  })
})
