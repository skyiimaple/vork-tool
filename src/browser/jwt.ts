import { decodeJwt as decode } from '@telosia/core/jwt'
import type { Result } from './result'
export function decodeJwt(input: string): Result<{ header: unknown; payload: unknown }> {
  // This screen inspects untrusted token content; authorization still uses jose in apps/api.
  const parts = input.trim().split('.')
  const normalized = parts
    .map((part, index) =>
      index < 2 ? part.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : part,
    )
    .join('.')
  const result = decode(normalized, { signatureMode: 'inspection' })
  if (!result.ok) return { ok: false, error: result.error.message }
  return { ok: true, value: { header: result.value.header, payload: result.value.payload } }
}
