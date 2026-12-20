import { runRegex as run, type RegexMatch } from '@telosia/core/regex'
import { fromCoreResult, type Result } from './result'

export type { RegexMatch }

export function runRegex(pattern: string, flags: string, text: string): Result<RegexMatch[]> {
  return fromCoreResult(run(pattern, flags, text))
}
