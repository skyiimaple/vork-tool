import { formatJson as format, minifyJson as minify } from '@telosia/core/json'
import type { Result } from './result'

// Keep the original screen's localized location hint; parsing/serialization live in core.
function syntaxMessage(input: string): string {
  try {
    JSON.parse(input)
  } catch (error) {
    const detail = error instanceof Error ? error.message : ''
    const lineColumn = detail.match(/line\s+(\d+)\s+column\s+(\d+)/i)
    if (lineColumn) return `JSON 格式无效（第 ${lineColumn[1]} 行，第 ${lineColumn[2]} 列）`
    const position = detail.match(/position\s+(\d+)/i)
    if (position) {
      const lines = input.slice(0, Number(position[1])).split('\n')
      return `JSON 格式无效（第 ${lines.length} 行，第 ${lines.at(-1)!.length + 1} 列）`
    }
  }
  return 'JSON 格式无效，请检查括号、引号和逗号'
}
export function formatJson(input: string, indent = 2): Result<string> {
  const result = format(input, indent)
  return result.ok
    ? { ok: true, value: result.value }
    : {
        ok: false,
        error: result.error.code === 'INVALID_JSON' ? syntaxMessage(input) : result.error.message,
      }
}
export function minifyJson(input: string): Result<string> {
  const result = minify(input)
  return result.ok ? { ok: true, value: result.value } : { ok: false, error: syntaxMessage(input) }
}
