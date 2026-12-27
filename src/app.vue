<script setup lang="ts">
import { defineStore } from 'pinia'
import { computed, defineAsyncComponent, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  VAppShell,
  VButton,
  VIcon,
  VIconButton,
  VInput,
  VSidebar,
  VToastHost,
  VTopbar,
} from 'vork-ui'
import { findTool, tools, type ToolDefinition } from './catalog'
import { readFavorites, writeFavorites } from './features/favorites/storage'
import { pushRecent, readRecent, writeRecent } from './features/recent/storage'
import { bindScrollPane, resetScrollPane } from './utils/scroll-pane'
import ToolCard from './tool-card.vue'

const AgentDialog = defineAsyncComponent(() => import('./agent-dialog.vue'))

const brandName = "Maple's 工具箱"
const brandMark = `${import.meta.env.BASE_URL}maple-toolbox-mark.svg`
const validSlugs = new Set(tools.map((t) => t.slug))

const usePrefs = defineStore('preferences', () => {
  const favorites = ref(readFavorites(validSlugs))
  const recent = ref(readRecent(validSlugs))
  const layout = ref(localStorage.getItem('shrimp:layout') === 'grouped' ? 'grouped' : 'grid')
  watch(layout, (value) => localStorage.setItem('shrimp:layout', value))
  const theme = ref(
    localStorage.getItem('shrimp:theme') || localStorage.getItem('vork:theme') || 'system',
  )
  watch(favorites, (v) => writeFavorites(v), { deep: true })
  watch(recent, (v) => writeRecent(v), { deep: true })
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
  return { favorites, recent, theme, layout }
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

const query = ref('')
const category = ref('全部')
const favoriteOnly = ref(false)
const agent = ref(false)
const categories = ['全部', '编码转换', '数据处理', '日期时间', '开发辅助', '网络工具']

const categoryCounts = computed<Record<string, number>>(() => {
  const counts: Record<string, number> = { 全部: tools.length }
  for (const t of tools) {
    counts[t.category] = (counts[t.category] ?? 0) + 1
  }
  return counts
})

const activeTool = computed<ToolDefinition | undefined>(() => {
  if (route.path === '/') return undefined
  const slug = route.path.split('/').at(-1) || ''
  return findTool(slug)
})

const recentTools = computed<ToolDefinition[]>(() =>
  prefs.recent
    .map((slug) => findTool(slug))
    .filter((item): item is ToolDefinition => Boolean(item)),
)

function search(value: string | number) {
  query.value = String(value)
  if (route.path !== '/') void router.push('/')
}

const hasActiveFilter = computed(
  () => Boolean(query.value.trim()) || category.value !== '全部' || favoriteOnly.value,
)

function resetFilters() {
  query.value = ''
  category.value = '全部'
  favoriteOnly.value = false
}

const matches = computed(() => {
  const q = query.value.trim().toLowerCase()
  return tools.filter(
    (t) =>
      (category.value === '全部' || t.category === category.value) &&
      (!favoriteOnly.value || prefs.favorites.includes(t.slug)) &&
      (!q || [t.name, t.description, t.slug, ...t.keywords].join(' ').toLowerCase().includes(q)),
  )
})

const gridHeading = computed(() => {
  if (query.value.trim()) return `搜索「${query.value.trim()}」`
  if (favoriteOnly.value) return '我的收藏'
  return category.value === '全部' ? '全部工具' : category.value
})

const groups = computed(() =>
  categories
    .slice(1)
    .map((name) => ({ name, items: matches.value.filter((t) => t.category === name) }))
    .filter((g) => g.items.length),
)
const displayGroups = computed(() =>
  prefs.layout === 'grid' ? [{ name: gridHeading.value, items: matches.value }] : groups.value,
)
const pinned = computed(() => matches.value.filter((t) => prefs.favorites.includes(t.slug)))
const showPinnedSection = computed(
  () =>
    pinned.value.length > 0 &&
    !favoriteOnly.value &&
    !query.value.trim() &&
    (prefs.layout === 'grouped' || category.value === '全部'),
)

function isFavorite(slug: string) {
  return prefs.favorites.includes(slug)
}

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
  if (favoriteOnly.value) category.value = '全部'
  if (route.path !== '/') void router.push('/')
  closeMobile?.()
}

function focusSearchInput() {
  const input = document.querySelector<HTMLInputElement>('.tool-topbar-search input')
  if (!input) return
  input.focus()
  input.select()
}

function handleGlobalKeydown(event: KeyboardEvent) {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    focusSearchInput()
    return
  }
  if (event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey) {
    const target = event.target as HTMLElement | null
    const tag = target?.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
      return
    }
    event.preventDefault()
    focusSearchInput()
  }
}

let stopPaneScroll: (() => void) | undefined

onMounted(() => {
  stopPaneScroll = bindScrollPane(() => document.querySelector('.vk-shell__content'))
  window.addEventListener('keydown', handleGlobalKeydown)
})

onUnmounted(() => {
  stopPaneScroll?.()
  window.removeEventListener('keydown', handleGlobalKeydown)
})

watch(
  () => activeTool.value?.slug,
  (slug) => {
    if (slug) prefs.recent = pushRecent(prefs.recent, slug)
  },
  { immediate: true },
)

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
      :sidebar-width="232"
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

          <div class="sidebar-section">
            <span class="sidebar-section-label">工具分类</span>
            <div class="space-y-1">
              <v-button
                v-for="c in categories"
                :key="c"
                :variant="route.path === '/' && category === c && !favoriteOnly ? 'secondary' : 'ghost'"
                size="sm"
                block
                :icon="categoryIcons[c] || 'layout-grid'"
                class="sidebar-nav-btn"
                @click="selectSidebarCategory(c, closeMobile)"
              >
                <span class="sidebar-btn-label">{{ c }}</span>
                <span class="sidebar-count">{{ categoryCounts[c] ?? 0 }}</span>
              </v-button>
              <v-button
                :variant="route.path === '/' && favoriteOnly ? 'secondary' : 'ghost'"
                size="sm"
                block
                icon="heart"
                class="sidebar-nav-btn"
                @click="selectSidebarFavorites(closeMobile)"
              >
                <span class="sidebar-btn-label">我的收藏</span>
                <span class="sidebar-count">{{ prefs.favorites.length }}</span>
              </v-button>
            </div>
          </div>

          <div v-if="recentTools.length" class="sidebar-section">
            <span class="sidebar-section-label">最近使用</span>
            <div class="space-y-0.5">
              <router-link
                v-for="item in recentTools"
                :key="item.slug"
                :to="item.path"
                class="tool-sidebar-item"
                :class="{ 'is-active': activeTool?.slug === item.slug }"
                @click="closeMobile?.()"
              >
                <v-icon :name="item.icon" :size="15" />
                <span class="truncate">{{ item.name }}</span>
              </router-link>
            </div>
          </div>

          <template #footer>
            <p class="sidebar-footer-note">本地优先 · ⌘K 搜索 · ⌘B 折叠边栏</p>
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
                placeholder="搜索工具、关键词… (⌘K)"
                aria-label="搜索工具"
                clearable
                @update:model-value="search"
              />
            </div>
          </template>

          <template #right>
            <div class="header-actions">
              <v-icon-button
                v-if="activeTool"
                variant="ghost"
                size="sm"
                icon="heart"
                :class="{ 'is-favorite': isFavorite(activeTool.slug) }"
                :label="`${isFavorite(activeTool.slug) ? '取消收藏' : '收藏'}${activeTool.name}`"
                :title="`${isFavorite(activeTool.slug) ? '取消收藏' : '收藏'}${activeTool.name}`"
                :aria-pressed="isFavorite(activeTool.slug)"
                @click="toggle(activeTool.slug)"
              />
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

            <div v-if="hasActiveFilter" class="filter-bar">
              <span class="filter-bar-summary">
                已筛选：
                <strong>{{ favoriteOnly ? '我的收藏' : category }}</strong>
                <template v-if="query.trim()"> · 关键词「{{ query.trim() }}」</template>
                （{{ matches.length }} 个结果）
              </span>
              <v-button variant="ghost" size="sm" @click="resetFilters">重置筛选</v-button>
            </div>

            <section v-if="showPinnedSection" id="favorites" class="section-block">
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
                  :active="isFavorite(tool.slug)"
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
                  :active="isFavorite(tool.slug)"
                  @toggle="toggle(tool.slug)"
                />
              </div>
            </section>

            <div v-if="!matches.length" class="empty">
              <p>没有匹配的工具，试试切换分类或更换关键词。</p>
              <v-button variant="outline" size="sm" @click="resetFilters">重置筛选</v-button>
            </div>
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
