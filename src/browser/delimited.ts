import {
  delimitedToJson as toJson,
  jsonToDelimited as toDelimited,
  type Delimiter,
} from '@telosia/core/csv'
import { fromCoreResult, type Result } from './result'

export type { Delimiter }

export function delimitedToJson(input: string, delimiter: Delimiter): Result<string> {
  return fromCoreResult(toJson(input, delimiter))
}

export function jsonToDelimited(input: string, delimiter: Delimiter): Result<string> {
  return fromCoreResult(toDelimited(input, delimiter))
}
