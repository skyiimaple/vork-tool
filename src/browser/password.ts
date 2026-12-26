import {
  analyzePassword,
  generatePassword as generate,
  type PasswordOptions,
} from '@vorkkit/core/password'
import { fromCoreResult, type Result } from './result'

export { analyzePassword }
export type { PasswordOptions }

export function generatePassword(options: PasswordOptions): Result<string> {
  return fromCoreResult(generate(options))
}
