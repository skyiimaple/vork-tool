import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './app.vue'

function stubMatchMedia(mobile = false) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: query.includes('max-width: 767px') ? mobile : false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  )
}

async function mountApp() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:pathMatch(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/')
  await router.isReady()
  return mount(App, {
    global: {
      plugins: [createPinia(), router],
    },
  })
}

describe('tool app shell layout', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('expands sidebar by default, filters from it, and shows topbar brand only when hidden', async () => {
    stubMatchMedia(false)
    const wrapper = await mountApp()

    // Default state: sidebar is expanded and holds the brand while search stays in topbar
    expect(wrapper.find('.vk-shell__aside').classes()).not.toContain('vk-shell__aside--hidden')
    expect(wrapper.find('.vk-topbar__left .brand').exists()).toBe(false)
    const sidebarBrand = wrapper.find('.vk-shell__aside .brand')
    expect(sidebarBrand.exists()).toBe(true)
    expect(sidebarBrand.text()).toContain("Maple's 工具箱")
    expect(sidebarBrand.find('img.brand-icon').attributes('src')).toMatch(
      /maple-toolbox-mark\.svg$/,
    )
    expect(wrapper.find('.vk-topbar__left [aria-label="打开分类菜单"]').exists()).toBe(false)
    expect(wrapper.find('.hero-search').exists()).toBe(false)
    expect(wrapper.find('.vk-topbar__center [aria-label="搜索工具"]').exists()).toBe(true)
    expect(wrapper.find('.home h1').text()).toBe("Maple's 工具箱")

    // Categories are filtered from the sidebar
    const allToolsCount = wrapper.findAll('.catalog article').length
    const encodingBtn = wrapper
      .findAll('.vk-shell__aside button')
      .find((btn) => btn.text().includes('编码转换'))
    expect(encodingBtn).toBeTruthy()
    await encodingBtn!.trigger('click')
    const filteredCount = wrapper.findAll('.catalog article').length
    expect(filteredCount).toBeGreaterThan(0)
    expect(filteredCount).toBeLessThan(allToolsCount)

    // Collapse sidebar: it hides (0px) and the brand moves to the topbar
    await wrapper.find('.vk-shell__crosshair').trigger('click')
    expect(wrapper.find('.vk-shell__aside').classes()).toContain('vk-shell__aside--hidden')
    const topbarBrand = wrapper.find('.vk-topbar__left .brand')
    expect(topbarBrand.exists()).toBe(true)
    expect(topbarBrand.attributes('aria-label')).toBe("Maple's 工具箱")
    expect(topbarBrand.text()).toContain("Maple's 工具箱")
    expect(topbarBrand.find('img.brand-icon').attributes('src')).toMatch(/maple-toolbox-mark\.svg$/)
    expect(wrapper.find('.vk-topbar__center [aria-label="搜索工具"]').exists()).toBe(true)
  })
})
