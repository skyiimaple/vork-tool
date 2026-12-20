import {
  analyzePassword,
  generatePassword as generate,
  type PasswordOptions,
} from '@telosia/core/password'
import { fromCoreResult, type Result } from './result'

export { analyzePassword }
export type { PasswordOptions }

export function generatePassword(options: PasswordOptions): Result<string> {
  return fromCoreResult(generate(options))
}
