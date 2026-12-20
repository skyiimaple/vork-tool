import type { ApiResult } from '@telosia/vork-sdk'
export function readEnvelope(value: unknown): ApiResult<unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    !('success' in value) ||
    typeof value.success !== 'boolean' ||
    !('data' in value) ||
    !('message' in value) ||
    typeof value.message !== 'string'
  )
    throw new Error('服务返回了无效的响应格式')
  return value as ApiResult<unknown>
}

export function apiUrl(path: string): string {
  return `${(import.meta.env.VITE_API_BASE ?? '').replace(/\/$/, '')}${path}`
}
