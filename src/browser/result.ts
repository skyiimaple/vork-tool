export type Result<T> = { ok: true; value: T } | { ok: false; error: string }

export const failure = (error: string): Result<never> => ({ ok: false, error })

export function fromCoreResult<T>(
  result: { ok: true; value: T } | { ok: false; error: { message: string } },
): Result<T> {
  return result.ok ? result : { ok: false, error: result.error.message }
}
