import { diffJson as diff, type JsonChange, type JsonPatch } from '@telosia/core/json'
import { fromCoreResult, type Result } from './result'

export type { JsonChange, JsonPatch }

export function diffJson(
  leftInput: string,
  rightInput: string,
): Result<{ changes: JsonChange[]; patch: JsonPatch[] }> {
  return fromCoreResult(diff(leftInput, rightInput))
}
