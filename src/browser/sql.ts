import { formatSql as format } from '@vorkkit/core/sql'
import { fromCoreResult, type Result } from './result'

export function formatSql(input: string): Result<string> {
  return fromCoreResult(format(input))
}
