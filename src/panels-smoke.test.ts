import { describe, expect, it, vi } from 'vitest'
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

describe('all schema panel actions are wired to executable functions', () => {
  it.each(tools.filter((tool) => !special.has(tool.slug)))(
    '$slug default actions',
    async (tool) => {
      const panel = await loadPanel(tool.slug)
      expect(panel).toBeDefined()
      // This is an offline wiring check. Remote data is covered by the provider fixtures.
      const fetch = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline fixture'))
      try {
        for (const action of panel!.actions) {
          try {
            const result: unknown = await action.run(panel!.fields.map((field) => field.value))
            expect(result).not.toBeUndefined()
            if (result && typeof result === 'object' && 'ok' in result && !result.ok) {
              expect('error' in result && typeof result.error === 'string').toBe(true)
            }
          } catch (error) {
            // Empty/default user input may be rejected; missing functions and bad bindings may not.
            expect(error).toBeInstanceOf(Error)
            expect(error instanceof TypeError || error instanceof ReferenceError).toBe(false)
          }
        }
      } finally {
        fetch.mockRestore()
      }
    },
  )
})
