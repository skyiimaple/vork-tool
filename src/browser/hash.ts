import { hashText as hash } from '@vorkkit/core/hash'
export type { HashAlgorithm } from '@vorkkit/core/hash'
import type { HashAlgorithm } from '@vorkkit/core/hash'
export async function hashText(text: string, algorithm: HashAlgorithm): Promise<string> {
  const result = await hash(text, algorithm)
  if (!result.ok) throw new Error(result.error.message)
  return result.value
}
