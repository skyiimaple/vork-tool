import axios, { type AxiosResponse } from 'axios'
import { apiUrl, readEnvelope } from '../api'
import type { JevRequest } from './request'

export interface JevAnswer {
  type: 'noul' | 'choice' | 'score'
  noul?: number
  choice?: string
  score?: number
  confidence?: number
  probabilities?: Record<string, number>
  legend?: Record<string, string>
}

export interface JevResponse {
  model: string
  answers: Record<string, JevAnswer>
  usage: { input_tokens: number; output_tokens: number }
}

export class JevApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
    this.name = 'JevApiError'
  }
}

const errorMessages: Record<number, string> = {
  401: 'API Key 无效，请检查后重试',
  422: '请求内容未通过 Jev 校验，请检查问题结构',
  429: '请求过于频繁，请稍后重试',
  529: 'Jev 服务暂时繁忙，请稍后重试',
}

export async function evaluateJev(
  apiKey: string,
  request: JevRequest,
  signal?: AbortSignal,
): Promise<JevResponse> {
  let response: AxiosResponse<unknown>
  try {
    response = await axios.request({
      url: apiUrl('/api/v1/jev/evaluate'),
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey.trim() ? { Authorization: `Bearer ${apiKey.trim()}` } : {}),
      },
      data: request,
      signal,
      validateStatus: () => true,
    })
  } catch (error) {
    if (
      (error instanceof DOMException && error.name === 'AbortError') ||
      (axios.isAxiosError(error) && error.code === 'ERR_CANCELED')
    ) {
      throw error
    }
    throw new JevApiError(0, '无法连接本地服务，请确认后端已启动')
  }
  const envelope = readEnvelope(response.data)
  if (response.status < 200 || response.status >= 300 || !envelope.success) {
    const message =
      envelope &&
      typeof envelope === 'object' &&
      'message' in envelope &&
      typeof envelope.message === 'string'
        ? envelope.message
        : (errorMessages[response.status] ?? 'Jev 请求失败，请稍后重试')
    throw new JevApiError(response.status, message)
  }
  const data: unknown = envelope.data
  if (!data || typeof data !== 'object' || !('answers' in data) || !('model' in data)) {
    throw new JevApiError(502, 'Jev 返回了无法识别的结果')
  }
  return data as JevResponse
}
