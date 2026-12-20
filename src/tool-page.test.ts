import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { reactive } from 'vue'
const mocks = vi.hoisted(() => ({ load: vi.fn() }))
vi.mock('./panels', () => ({ loadPanel: mocks.load }))
let route: ReturnType<typeof reactive<{ path: string }>>
vi.mock('vue-router', () => ({ useRoute: () => route }))
import ToolPage from './tool-page.vue'
describe('tool routing async isolation', () => {
  it('ignores stale lazy panel and pending operation results', async () => {
    route = reactive({ path: '/tools/json' })
    let resolveOld: (value: unknown) => void = () => {}
    let resolveOperation: (value: unknown) => void = () => {}
    const old = new Promise((resolve) => (resolveOld = resolve))
    const pending = new Promise((resolve) => (resolveOperation = resolve))
    mocks.load
      .mockReturnValueOnce(old)
      .mockResolvedValueOnce({
        fields: [{ label: '新输入', value: 'new' }],
        actions: [{ label: '延迟操作', run: () => pending }],
      })
      .mockResolvedValueOnce({
        fields: [{ label: '第三输入', value: 'third' }],
        actions: [{ label: '第三操作', run: () => '' }],
      })
    const wrapper = mount(ToolPage, {
      global: { stubs: { RouterLink: { template: '<a><slot /></a>' }, SpecialPanel: true } },
    })
    route.path = '/tools/base64'
    await flushPromises()
    resolveOld({ fields: [{ label: '旧输入', value: 'old' }], actions: [] })
    await flushPromises()
    expect(wrapper.text()).toContain('新输入')
    expect(wrapper.text()).not.toContain('旧输入')
    await wrapper.get('button').trigger('click')
    route.path = '/tools/url'
    await flushPromises()
    resolveOperation('过期输出')
    await flushPromises()
    expect(wrapper.text()).toContain('第三输入')
    expect(wrapper.find('[aria-label="输出结果"]').attributes('value')).not.toBe('过期输出')
    wrapper.unmount()
  })
  it('shows a loading failure instead of rendering an unrelated special tool', async () => {
    route = reactive({ path: '/jwt' })
    mocks.load.mockRejectedValueOnce(new Error('chunk failed'))
    const wrapper = mount(ToolPage, {
      global: { stubs: { RouterLink: { template: '<a><slot /></a>' }, SpecialPanel: true } },
    })
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('工具加载失败')
    expect(wrapper.findComponent({ name: 'SpecialPanel' }).exists()).toBe(false)
    wrapper.unmount()
  })
})
