import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import SpecialPanel from './special-panel.vue'
describe('camera resource lifecycle', () => {
  it('stops recording after 30 seconds and releases tracks on unmount', async () => {
    vi.useFakeTimers()
    const stopTrack = vi.fn()
    const stopRecording = vi.fn()
    const media = { getTracks: () => [{ stop: stopTrack }] }
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: vi.fn().mockResolvedValue(media) },
    })
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
    class Recorder {
      state = 'inactive'
      mimeType = 'video/webm'
      ondataavailable = undefined
      onstop = undefined
      start() {
        this.state = 'recording'
      }
      stop() {
        this.state = 'inactive'
        stopRecording()
      }
    }
    vi.stubGlobal('MediaRecorder', Recorder)
    const wrapper = mount(SpecialPanel, { props: { slug: 'camera-recorder' } })
    await wrapper
      .findAll('button')
      .find((b) => b.text() === '启动摄像头')!
      .trigger('click')
    await flushPromises()
    await wrapper
      .findAll('button')
      .find((b) => b.text() === '开始录像')!
      .trigger('click')
    await vi.advanceTimersByTimeAsync(30000)
    expect(stopRecording).toHaveBeenCalledOnce()
    wrapper.unmount()
    expect(stopTrack).toHaveBeenCalledOnce()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })
  it('does not turn an unsupported slug into a domain lookup form', async () => {
    const wrapper = mount(SpecialPanel, { props: { slug: 'json' } })
    expect(wrapper.get('[role="alert"]').text()).toContain('未正确加载')
    expect(wrapper.findAll('button').some((button) => button.text() === '查询')).toBe(false)
    wrapper.unmount()
  })
})
