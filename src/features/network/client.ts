import axios from 'axios'
import { apiUrl, readEnvelope } from '../api'

export interface IpLookupResult {
  ip: string
  type: string
  country: string
  countryCode: string
  region: string
  city: string
  isp: string
  organization: string
  asn: string
  timezone: string
  utc: string
}

export interface DnsLookupResult {
  name: string
  status: number
  records: { name: string; type: string; ttl: number; value: string }[]
}

export async function queryNetwork<T = unknown>(
  mode: 'ip' | 'dns',
  input: string,
  type = 'A',
  signal?: AbortSignal,
): Promise<T> {
  const query = new URLSearchParams({ mode, input: input.trim(), type })
  const response = await axios.request({
    url: apiUrl(`/api/v1/network/lookup?${query}`),
    method: 'GET',
    signal,
    validateStatus: () => true,
  })
  const envelope = readEnvelope(response.data)
  const data: unknown = envelope.data
  if (response.status < 200 || response.status >= 300 || !envelope.success) {
    const message =
      envelope &&
      typeof envelope === 'object' &&
      'message' in envelope &&
      typeof envelope.message === 'string'
        ? envelope.message
        : '查询失败，请稍后重试'
    throw new Error(message)
  }
  if (!data || typeof data !== 'object') throw new Error('查询服务返回了无效数据')
  return data as T
}
