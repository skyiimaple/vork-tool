import { hashText as hash } from '@telosia/core/hash'
export type { HashAlgorithm } from '@telosia/core/hash'
import type { HashAlgorithm } from '@telosia/core/hash'
export async function hashText(text: string, algorithm: HashAlgorithm): Promise<string> {
  const result = await hash(text, algorithm)
  if (!result.ok) throw new Error(result.error.message)
  return result.value
}
