import {
  convertRadix as convert,
  decodeUrlComponent as decode,
  encodeUrlComponent,
  parseQueryParameters as parse,
  type QueryParameter,
  type Radix,
} from '@telosia/core/encoding'
import { fromCoreResult, type Result } from './result'

export { encodeUrlComponent }
export type { QueryParameter, Radix }

export function decodeUrlComponent(input: string): Result<string> {
  return fromCoreResult(decode(input))
}

export function parseQueryParameters(input: string): Result<QueryParameter[]> {
  return fromCoreResult(parse(input))
}

export function convertRadix(input: string, from: Radix, to: Radix): Result<string> {
  return fromCoreResult(convert(input, from, to))
}
