import { afterEach, describe, expect, it, vi } from 'vitest'
import { RUNTIME_MAX_CODE_LENGTH } from './runtime-playground-protocol'
import { RuntimeRunner } from './runtime-playground-runner'

class FakeWorker {
  onmessage: ((event: MessageEvent) => void) | null = null
  onerror: (() => void) | null = null
  posted: { runId: string; code: string } | undefined
  terminated = false

  postMessage(message: { runId: string; code: string }) {
    this.posted = message
  }

  terminate() {
    this.terminated = true
  }

  emit(message: unknown) {
    this.onmessage?.({ data: message } as MessageEvent)
  }
}

describe('RuntimeRunner', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('routes stdout and ignores stale run messages', () => {
    const worker = new FakeWorker()
    vi.stubGlobal(
      'Worker',
      class {
        constructor() {
          return worker
        }
      },
    )
    const runner = new RuntimeRunner()
    const events: unknown[] = []

    runner.run('javascript', 'console.log(1 + 1)', (event) => events.push(event))
    const runId = worker.posted!.runId
    worker.emit({ type: 'stdout', runId: 'old', text: 'stale' })
    worker.emit({ type: 'stdout', runId, text: '2\n' })
    worker.emit({ type: 'done', runId })

    expect(events).toEqual([{ type: 'stdout', text: '2\n' }, { type: 'done' }])
  })

  it('terminates a hanging run and can create a new worker afterward', () => {
    vi.useFakeTimers()
    const workers: FakeWorker[] = []
    vi.stubGlobal(
      'Worker',
      class {
        constructor() {
          const worker = new FakeWorker()
          workers.push(worker)
          return worker
        }
      },
    )
    const runner = new RuntimeRunner()
    const firstEvents: unknown[] = []
    runner.run('python', 'while True: pass', (event) => firstEvents.push(event))
    workers[0].emit({ type: 'status', runId: workers[0].posted!.runId, status: 'ready' })
    vi.advanceTimersByTime(3_000)

    expect(workers[0].terminated).toBe(true)
    expect(firstEvents).toContainEqual({ type: 'error', error: '执行超时，已终止运行' })

    const secondEvents: unknown[] = []
    runner.run('python', 'print(1 + 1)', (event) => secondEvents.push(event))
    expect(workers).toHaveLength(2)
    workers[1].emit({ type: 'error', runId: workers[1].posted!.runId, error: 'Python 初始化失败' })
    expect(secondEvents).toContainEqual({ type: 'error', error: 'Python 初始化失败' })
  })

  it('allows a cold Python startup but still bounds code execution after ready', () => {
    vi.useFakeTimers()
    const worker = new FakeWorker()
    vi.stubGlobal(
      'Worker',
      class {
        constructor() {
          return worker
        }
      },
    )
    const runner = new RuntimeRunner()
    const events: unknown[] = []
    runner.run('python', 'while True: pass', (event) => events.push(event))
    const runId = worker.posted!.runId
    vi.advanceTimersByTime(5000)
    expect(worker.terminated).toBe(false)
    worker.emit({ type: 'status', runId, status: 'ready' })
    vi.advanceTimersByTime(3000)
    expect(worker.terminated).toBe(true)
    expect(events).toContainEqual({ type: 'error', error: '执行超时，已终止运行' })
  })

  it('rejects oversized code before creating a worker', () => {
    const worker = new FakeWorker()
    const WorkerConstructor = vi.fn(() => worker)
    vi.stubGlobal('Worker', WorkerConstructor)
    const runner = new RuntimeRunner()
    const events: unknown[] = []

    runner.run('javascript', 'x'.repeat(RUNTIME_MAX_CODE_LENGTH + 1), (event) => events.push(event))

    expect(WorkerConstructor).not.toHaveBeenCalled()
    expect(events).toContainEqual({ type: 'error', error: '代码不能超过 50,000 个字符' })
  })
})
