import { encodeBase64Utf8 as encode, decodeBase64Utf8 as decode } from '@telosia/core/base64'
import type { Result } from './result'
export function encodeBase64Utf8(input: string): string {
  return encode(input)
}
export function decodeBase64Utf8(input: string): Result<string> {
  const result = decode(input.trim())
  if (result.ok) return { ok: true, value: result.value.replace(/^\uFEFF/, '') }
  return {
    ok: false,
    error:
      result.error.code === 'INVALID_BASE64'
        ? 'Base64 内容格式无效'
        : 'Base64 内容不是有效的 UTF-8 文本',
  }
}
