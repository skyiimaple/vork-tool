import { beforeEach, describe, it, expect, vi } from 'vitest'
import { getHttpProxyStatus, sendHttpRequest } from './http/client'
import { evaluateJev } from './jev/client'
import { queryNetwork } from './network/client'
const mock = vi.fn()
beforeEach(() => {
  vi.stubGlobal('fetch', mock)
  mock.mockReset()
})
const ok = (data: unknown) => ({
  ok: true,
  status: 200,
  json: async () => ({ success: true, data, message: 'ok' }),
})
describe('versioned API envelope', () => {
  it('unwraps HTTP status and send while preserving old payload', async () => {
    const status = {
      available: true,
      allowedMethods: ['GET'],
      timeoutMs: 1000,
      maxResponseBytes: 5000,
      maxRedirects: 2,
    }
    mock.mockResolvedValueOnce(ok(status))
    expect(await getHttpProxyStatus()).toEqual(status)
    expect(mock.mock.calls[0]![0]).toBe('/api/v1/http/status')
    const sent = { status: 200, headers: {}, body: 'hello', bodyEncoding: 'text', durationMs: 1 }
    mock.mockResolvedValueOnce(ok(sent))
    expect(
      await sendHttpRequest({ method: 'GET', url: 'https://example.com', headers: {} }),
    ).toEqual(sent)
  })
  it('unwraps Jev and keeps authorization header', async () => {
    const data = { model: 'jev-latest', answers: {}, usage: { input_tokens: 1, output_tokens: 1 } }
    mock.mockResolvedValueOnce(ok(data))
    expect(
      await evaluateJev('test-only', { model: 'jev-latest', state: 'hi', questions: {} }),
    ).toEqual(data)
    expect(mock.mock.calls[0]![1].headers.Authorization).toBe('Bearer test-only')
  })
  it('omits Authorization for the server default key', async () => {
    mock.mockResolvedValueOnce(ok({ model: 'jev-latest', answers: {} }))
    await evaluateJev('', { model: 'jev-latest', state: 'hi', questions: {} })
    expect(new Headers(mock.mock.calls[0]![1].headers).has('authorization')).toBe(false)
  })
  it('unwraps network result and propagates error messages', async () => {
    mock.mockResolvedValueOnce(ok({ ip: '1.1.1.1' }))
    expect(await queryNetwork('ip', '1.1.1.1')).toEqual({ ip: '1.1.1.1' })
    mock.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ success: false, data: null, message: '请输入有效域名' }),
    })
    await expect(queryNetwork('dns', 'bad')).rejects.toThrow('请输入有效域名')
  })
})
