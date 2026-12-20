import { parseDateTime, parseTimestamp as parse } from '@telosia/core/timestamp'
import type { Result as CoreResult } from '@telosia/core/result'
import type { TimestampResult } from '@telosia/core/timestamp'
import type { Result } from './result'
export interface TimeResult {
  iso: string
  local: string
  seconds: number
  milliseconds: number
}
function display(result: CoreResult<TimestampResult>): Result<TimeResult> {
  if (!result.ok) return { ok: false, error: '请输入有效的日期或时间戳' }
  return {
    ok: true,
    value: {
      ...result.value,
      seconds: Math.floor(result.value.milliseconds / 1000),
      local: new Date(result.value.milliseconds).toLocaleString('zh-CN', { hour12: false }),
    },
  }
}
export function parseTimestamp(
  input: string,
  unit: 'seconds' | 'milliseconds',
): Result<TimeResult> {
  if (!/^-?\d+$/.test(input.trim())) return { ok: false, error: '时间戳只能包含整数' }
  const number = Number(input)
  if (!Number.isSafeInteger(number)) return { ok: false, error: '时间戳超出安全范围' }
  return display(parse(number, unit))
}
export function fromIso(input: string): Result<TimeResult> {
  const calendar = input.trim().match(/^([0-9]{4})-([0-9]{2})-([0-9]{2})/)
  if (calendar && !parseDateTime(`${calendar[1]}-${calendar[2]}-${calendar[3]}`).ok)
    return { ok: false, error: '请输入有效的日期或时间戳' }
  // The original browser tool accepts host-local date-time input; core's ISO API stays UTC.
  return display(parse(new Date(input).getTime(), 'milliseconds'))
}
