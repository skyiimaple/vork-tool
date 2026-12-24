import axios, { type AxiosResponse } from 'axios'
import { apiUrl, readEnvelope } from '../api'
import type { HttpProxyStatus, HttpSendRequest, HttpSendResponse } from './types'

export class ProxyApiError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message)
    this.name = 'ProxyApiError'
  }
}

export async function getHttpProxyStatus(): Promise<HttpProxyStatus> {
  let response: AxiosResponse<unknown>
  try {
    response = await axios.request({
      url: apiUrl('/api/v1/http/status'),
      method: 'GET',
      headers: { 'Cache-Control': 'no-cache' },
      validateStatus: () => true,
    })
  } catch {
    throw new ProxyApiError('NETWORK_ERROR', '无法连接本地代理服务')
  }
  if (response.status < 200 || response.status >= 300) {
    throw new ProxyApiError('NETWORK_ERROR', '无法连接本地代理服务')
  }
  const envelope = readEnvelope(response.data)
  const data: unknown = envelope.data
  if (
    !data ||
    typeof data !== 'object' ||
    typeof (data as HttpProxyStatus).available !== 'boolean' ||
    !Array.isArray((data as HttpProxyStatus).allowedMethods) ||
    !(data as HttpProxyStatus).allowedMethods.every((method) => typeof method === 'string') ||
    !Number.isFinite((data as HttpProxyStatus).timeoutMs) ||
    !Number.isFinite((data as HttpProxyStatus).maxResponseBytes) ||
    !Number.isFinite((data as HttpProxyStatus).maxRedirects)
  ) {
    throw new ProxyApiError('INVALID_RESPONSE', '本地代理返回了无效状态')
  }
  return data as HttpProxyStatus
}

export async function sendHttpRequest(
  request: HttpSendRequest,
  signal?: AbortSignal,
): Promise<HttpSendResponse> {
  let response: AxiosResponse<unknown>
  try {
    response = await axios.request({
      url: apiUrl('/api/v1/http/send'),
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: request,
      signal,
      validateStatus: () => true,
    })
  } catch {
    throw new ProxyApiError('NETWORK_ERROR', '无法连接本地代理服务，请确认后端已启动')
  }
  const envelope = readEnvelope(response.data)
  const data: unknown = envelope.data
  if (response.status < 200 || response.status >= 300 || !envelope.success) {
    const error = envelope
    throw new ProxyApiError(String(error.code), error?.message ?? '请求失败，请稍后重试')
  }
  return data as HttpSendResponse
}
