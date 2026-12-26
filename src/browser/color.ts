import { convertColor as convert, type ColorValues } from '@vorkkit/core/color'
import { fromCoreResult, type Result } from './result'

export type { ColorValues }

export function convertColor(input: string): Result<ColorValues> {
  return fromCoreResult(convert(input))
}
