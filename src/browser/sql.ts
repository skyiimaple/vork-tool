import { formatSql as format } from '@telosia/core/sql'
import { fromCoreResult, type Result } from './result'

export function formatSql(input: string): Result<string> {
  return fromCoreResult(format(input))
}
