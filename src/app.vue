<script setup lang="ts">
import { defineStore } from 'pinia'
import { computed, defineAsyncComponent, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { VAppShell, VButton, VIconButton, VInput, VSidebar, VToastHost, VTopbar } from 'vork-ui'
import { tools } from './catalog'
import { readFavorites, writeFavorites } from './features/favorites/storage'
import { bindScrollPane, resetScrollPane } from './utils/scroll-pane'
import ToolCard from './tool-card.vue'

const AgentDialog = defineAsyncComponent(() => import('./agent-dialog.vue'))

const brandName = "Maple's 工具箱"
const brandMark = `${import.meta.env.BASE_URL}maple-toolbox-mark.svg`

const usePrefs = defineStore('preferences', () => {
  const favorites = ref(readFavorites(new Set(tools.map((t) => t.slug))))
  const layout = ref(localStorage.getItem('shrimp:layout') === 'grouped' ? 'grouped' : 'grid')
  watch(layout, (value) => localStorage.setItem('shrimp:layout', value))
  const theme = ref(
    localStorage.getItem('shrimp:theme') || localStorage.getItem('vork:theme') || 'system',
  )
  watch(favorites, (v) => writeFavorites(v), { deep: true })
  const media =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null
  const apply = () => {
    const dark = theme.value === 'dark' || (theme.value === 'system' && Boolean(media?.matches))
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light')
    document.documentElement.classList.toggle('dark', dark)
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
  }
  watch(
    theme,
    (v) => {
      localStorage.setItem('shrimp:theme', v)
      localStorage.setItem('vork:theme', v)
      apply()
    },
    { immediate: true },
  )
  media?.addEventListener('change', apply)
  onUnmounted(() => media?.removeEventListener('change', apply))
  return { favorites, theme, layout }
})

const prefs = usePrefs()
const themeIcon = computed(() =>
  prefs.theme === 'light' ? 'sun' : prefs.theme === 'dark' ? 'moon' : 'monitor',
)
const themeName = computed(() =>
  prefs.theme === 'light' ? '浅色' : prefs.theme === 'dark' ? '深色' : '跟随系统',
)
function cycleTheme() {
  prefs.theme = prefs.theme === 'light' ? 'dark' : prefs.theme === 'dark' ? 'system' : 'light'
}

const route = useRoute()
const router = useRouter()
const mobileOpen = ref(false)
const mobileQuery =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(max-width: 767px)')
    : null
const isMobileViewport = ref(mobileQuery?.matches ?? false)
const syncMobileViewport = () => {
  isMobileViewport.value = mobileQuery?.matches ?? false
}
mobileQuery?.addEventListener('change', syncMobileViewport)
onUnmounted(() => mobileQuery?.removeEventListener('change', syncMobileViewport))
const categoryIcons: Record<string, string> = {
  全部: 'layout-grid',
  编码转换: 'binary',
  数据处理: 'braces',
  日期时间: 'clock-3',
  开发辅助: 'code-xml',
  网络工具: 'earth',
}

function search(value: string | number) {
  query.value = String(value)
  if (route.path !== '/') void router.push('/')
}

const query = ref('')
const category = ref('全部')
const favoriteOnly = ref(false)
const agent = ref(false)
const categories = ['全部', '编码转换', '数据处理', '日期时间', '开发辅助', '网络工具']

const matches = computed(() =>
  tools.filter(
    (t) =>
      (category.value === '全部' || t.category === category.value) &&
      (!favoriteOnly.value || prefs.favorites.includes(t.slug)) &&
      [t.name, t.description, ...t.keywords]
        .join(' ')
        .toLowerCase()
        .includes(query.value.toLowerCase()),
  ),
)

const groups = computed(() =>
  categories
    .slice(1)
    .map((name) => ({ name, items: matches.value.filter((t) => t.category === name) }))
    .filter((g) => g.items.length),
)
const displayGroups = computed(() =>
  prefs.layout === 'grid' ? [{ name: '全部工具', items: matches.value }] : groups.value,
)
const pinned = computed(() => matches.value.filter((t) => prefs.favorites.includes(t.slug)))

function toggle(slug: string) {
  prefs.favorites = prefs.favorites.includes(slug)
    ? prefs.favorites.filter((s) => s !== slug)
    : [...prefs.favorites, slug]
}

function selectSidebarCategory(next: string, closeMobile?: () => void) {
  category.value = next
  favoriteOnly.value = false
  if (route.path !== '/') void router.push('/')
  closeMobile?.()
}

function selectSidebarFavorites(closeMobile?: () => void) {
  favoriteOnly.value = !favoriteOnly.value
  if (route.path !== '/') void router.push('/')
  closeMobile?.()
}

let stopPaneScroll: (() => void) | undefined

onMounted(() => {
  stopPaneScroll = bindScrollPane(() => document.querySelector('.vk-shell__content'))
})

onUnmounted(() => stopPaneScroll?.())

watch(
  () => route.fullPath,
  async () => {
    await nextTick()
    resetScrollPane('.vk-shell__content')
  },
)
</script>

<template>
  <div class="app tool-shell-host" :class="`layout-${prefs.layout}`">
    <v-app-shell
      v-model:mobile-open="mobileOpen"
      collapse-mode="hidden"
      storage-key="vork-tool:sidebar:v2"
      :topbar-height="54"
      :sidebar-width="224"
    >
      <template #sidebar="{ closeMobile }">
        <v-sidebar>
          <template #brand>
            <router-link
              to="/"
              class="brand min-w-0 flex-1"
              :aria-label="brandName"
              @click="closeMobile?.()"
            >
              <img
                class="brand-icon"
                :src="brandMark"
                alt=""
                width="30"
                height="30"
                decoding="async"
              />
              <span class="brand-name truncate">{{ brandName }}</span>
            </router-link>
          </template>

          <div class="space-y-1">
            <v-button
              v-for="c in categories"
              :key="c"
              :variant="category === c && !favoriteOnly ? 'secondary' : 'ghost'"
              size="sm"
              block
              :icon="categoryIcons[c] || 'layout-grid'"
              style="justify-content: flex-start"
              @click="selectSidebarCategory(c, closeMobile)"
            >
              {{ c }}
            </v-button>
            <v-button
              :variant="favoriteOnly ? 'secondary' : 'ghost'"
              size="sm"
              block
              icon="heart"
              style="justify-content: flex-start"
              @click="selectSidebarFavorites(closeMobile)"
            >
              我的收藏 ({{ prefs.favorites.length }})
            </v-button>
          </div>

          <template #footer>
            <p class="text-xs leading-relaxed" style="color: var(--vk-text-muted)">
              本地优先 · 全部工具在浏览器中运行 · ⌘B 折叠边栏
            </p>
          </template>
        </v-sidebar>
      </template>

      <template #topbar="{ collapsed, openMobile }">
        <v-topbar>
          <template #left>
            <v-icon-button
              v-if="isMobileViewport"
              variant="ghost"
              size="sm"
              icon="menu"
              label="打开分类菜单"
              @click="openMobile()"
            />
            <router-link
              v-if="collapsed || isMobileViewport"
              to="/"
              class="brand"
              :aria-label="brandName"
            >
              <img
                class="brand-icon"
                :src="brandMark"
                alt=""
                width="30"
                height="30"
                decoding="async"
              />
              <span class="brand-name">{{ brandName }}</span>
            </router-link>
          </template>

          <template #center>
            <div class="tool-topbar-search">
              <v-input
                :model-value="query"
                type="search"
                size="sm"
                prefix-icon="search"
                placeholder="搜索工具、关键词…"
                aria-label="搜索工具"
                clearable
                @update:model-value="search"
              />
            </div>
          </template>

          <template #right>
            <div class="header-actions">
              <v-icon-button
                class="layout-toggle"
                variant="ghost"
                size="sm"
                :icon="prefs.layout === 'grid' ? 'layout-grid' : 'rows-3'"
                :label="prefs.layout === 'grid' ? '切换为分类布局' : '切换为网格布局'"
                :title="prefs.layout === 'grid' ? '切换为分类布局' : '切换为网格布局'"
                @click="prefs.layout = prefs.layout === 'grid' ? 'grouped' : 'grid'"
              />
              <v-button
                variant="ghost"
                size="sm"
                icon="bot"
                aria-label="AI 助手"
                @click="agent = true"
              >
                <span class="agent-label">AI 助手</span>
              </v-button>
              <v-icon-button
                variant="ghost"
                size="sm"
                :icon="themeIcon"
                :label="`切换主题，当前为${themeName}`"
                :title="`主题：${themeName}`"
                @click="cycleTheme"
              />
            </div>
          </template>
        </v-topbar>
      </template>

      <template #default>
        <main>
          <div v-if="route.path === '/'" class="home">
            <h1 class="sr-only">{{ brandName }}</h1>

            <section
              v-if="prefs.layout === 'grouped' && pinned.length && !favoriteOnly"
              id="favorites"
              class="section-block"
            >
              <div class="section-heading">
                <div>
                  <span class="section-kicker">PINNED</span>
                  <h2>我的收藏</h2>
                </div>
                <span>{{ pinned.length }} 个工具</span>
              </div>
              <div class="catalog">
                <tool-card
                  v-for="tool in pinned"
                  :key="tool.slug"
                  :tool="tool"
                  :active="prefs.favorites.includes(tool.slug)"
                  @toggle="toggle(tool.slug)"
                />
              </div>
            </section>

            <section v-for="group in displayGroups" :key="group.name" class="section-block">
              <div class="section-heading">
                <div>
                  <span class="section-kicker">TOOLBOX</span>
                  <h2>{{ group.name }}</h2>
                </div>
                <span>{{ group.items.length }} 个工具</span>
              </div>
              <div class="catalog">
                <tool-card
                  v-for="tool in group.items"
                  :key="tool.slug"
                  :tool="tool"
                  :active="prefs.favorites.includes(tool.slug)"
                  @toggle="toggle(tool.slug)"
                />
              </div>
            </section>
            <p v-if="!matches.length" class="empty">没有匹配工具，试试其他关键词。</p>
          </div>
          <router-view v-else />
        </main>

        <footer>
          <p>本地优先 · 数据转换只在你的浏览器中完成</p>
          <a
            class="icp-link"
            href="https://beian.miit.gov.cn/"
            target="_blank"
            rel="noopener noreferrer"
            >粤ICP备2026165355号</a
          >
        </footer>
      </template>
    </v-app-shell>
    <agent-dialog v-if="agent" @close="agent = false" />
    <v-toast-host />
  </div>
</template>
