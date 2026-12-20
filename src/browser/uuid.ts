import { generateUuidBatch as generate } from '@telosia/core/uuid'
import type { Result } from './result'
export function generateUuidBatch(count: number): Result<string[]> {
  const result = generate(count)
  return result.ok
    ? { ok: true, value: [...result.value] }
    : {
        ok: false,
        error:
          result.error.code === 'INVALID_UUID_COUNT'
            ? '生成数量必须在 1 到 100 之间'
            : result.error.message,
      }
}
