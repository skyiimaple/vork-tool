import { analyzeCron as analyze } from '@telosia/core/cron'
import { fromCoreResult, type Result } from './result'

export function analyzeCron(
  expression: string,
  from = new Date(),
  count = 5,
): Result<{ description: string; nextRuns: string[] }> {
  return fromCoreResult(analyze(expression, from, count))
}
