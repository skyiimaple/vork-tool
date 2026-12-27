<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { VButton, VCard, VIcon, VInput, VSelect, VTextarea, type SelectValue } from 'vork-ui'
import { findTool } from './catalog'
import { loadPanel, type Panel } from './panels'
import SpecialPanel from './special-panel.vue'

const route = useRoute()
const tool = computed(() => findTool(route.path.split('/').at(-1) || ''))
const config = ref<Panel>()
const values = ref<string[]>([])
const output = ref('')
const error = ref('')
const listStats = ref('')
const busy = ref(false)
const loading = ref(false)
const loadError = ref('')

function reloadTool() {
  window.location.reload()
}

const copied = ref(false)
const copiedKey = ref('')
let generation = 0
let operation = 0

watch(
  () => tool.value?.slug,
  async (slug, _previous, onCleanup) => {
    const ticket = ++generation
    ++operation
    let active = true
    onCleanup(() => {
      active = false
      ++operation
    })
    loadError.value = ''
    config.value = undefined
    output.value = ''
    listStats.value = ''
    error.value = ''
    values.value = []
    busy.value = false
    copied.value = false
    copiedKey.value = ''
    loading.value = !!slug
    if (!slug) return
    try {
      const next = await loadPanel(slug)
      if (!active || ticket !== generation) return
      config.value = next
      values.value = next?.fields.map((f) => f.value) || []
    } catch (e) {
      if (active) loadError.value = e instanceof Error ? e.message : String(e)
    } finally {
      if (active && ticket === generation) loading.value = false
    }
  },
  { immediate: true },
)

async function run(index: number) {
  const current = config.value
  if (!current || !current.actions[index]) return
  const ticket = ++operation
  const page = generation
  busy.value = true
  error.value = ''
  try {
    let result = await current.actions[index]!.run([...values.value])
    if (ticket !== operation || page !== generation) return
    if (result && typeof result === 'object' && 'ok' in result) {
      const r = result as { ok: boolean; value?: unknown; error?: string }
      if (!r.ok) throw new Error(r.error)
      result = r.value
    }
    if (tool.value?.slug === 'list' && result && typeof result === 'object' && 'output' in result) {
      const list = result as {
        output: string
        inputCount: number
        outputCount: number
        duplicateCount: number
        emptyCount: number
      }
      listStats.value = `输入 ${list.inputCount} 行 · 输出 ${list.outputCount} 行 · 重复 ${list.duplicateCount} 行 · 空白 ${list.emptyCount} 行`
      output.value = list.output
    } else output.value = typeof result === 'string' ? result : JSON.stringify(result, null, 2)
  } catch (e) {
    if (ticket === operation && page === generation)
      error.value = e instanceof Error ? e.message : String(e)
  } finally {
    if (ticket === operation && page === generation) busy.value = false
  }
}

function clearOutput() {
  ++operation
  busy.value = false
  values.value = values.value.map(() => '')
  output.value = ''
  error.value = ''
  listStats.value = ''
}

function resetSample() {
  const current = config.value
  if (!current) return
  ++operation
  busy.value = false
  values.value = current.fields.map((f) => f.value)
  output.value = ''
  error.value = ''
  listStats.value = ''
}

function download() {
  const url = URL.createObjectURL(new Blob([output.value], { type: 'image/svg+xml' }))
  const a = document.createElement('a')
  a.href = url
  a.download = (tool.value?.slug || 'output') + '.svg'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const colorPreview = computed(() => {
  if (tool.value?.slug !== 'color' || !output.value) return ''
  try {
    return (JSON.parse(output.value) as { hex: string }).hex
  } catch {
    return ''
  }
})

const objectRows = computed(() => {
  try {
    const value: unknown = JSON.parse(output.value)
    return value && typeof value === 'object' && !Array.isArray(value)
      ? Object.entries(value).filter(
          (entry): entry is [string, string] => typeof entry[1] === 'string',
        )
      : []
  } catch {
    return []
  }
})

const emojiRows = computed(() => {
  if (tool.value?.slug !== 'emoji-picker') return []
  try {
    return JSON.parse(output.value) as Array<{ emoji: string; name: string }>
  } catch {
    return []
  }
})

async function copyValue(value: string, key?: string) {
  try {
    await navigator.clipboard.writeText(value)
    if (key) {
      copiedKey.value = key
      setTimeout(() => {
        if (copiedKey.value === key) copiedKey.value = ''
      }, 1200)
    }
  } catch {
    // Ignore clipboard rejection in restricted contexts.
  }
}

async function copy() {
  if (!output.value) return
  try {
    await navigator.clipboard.writeText(output.value)
    copied.value = true
    setTimeout(() => (copied.value = false), 1200)
  } catch {
    // Ignore clipboard rejection in restricted contexts.
  }
}

function updateSelect(index: number, val: SelectValue) {
  values.value[index] = String(val)
}

function handleRunShortcut(event: KeyboardEvent) {
  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter' && config.value && !busy.value) {
    event.preventDefault()
    void run(0)
  }
}

onMounted(() => window.addEventListener('keydown', handleRunShortcut))
onUnmounted(() => window.removeEventListener('keydown', handleRunShortcut))
</script>

<template>
  <div class="tool-page-top">
    <router-link to="/" aria-label="返回工具箱" class="tool-back text-sm">
      <v-icon name="arrow-left" :size="16" />
      返回工具箱
    </router-link>
    <span v-if="config" class="tool-shortcut-hint">⌘ / Ctrl + Enter 快速执行</span>
  </div>

  <template v-if="tool">
    <section class="tool-heading">
      <div class="tool-heading-row">
        <h1>{{ tool.name }}</h1>
        <span class="category">{{ tool.category }}</span>
      </div>
      <p>{{ tool.description }}</p>
    </section>

    <p v-if="loading" role="status" class="tool-loading">正在加载工具…</p>
    <div v-else-if="loadError" class="panel space-y-3">
      <p role="alert" class="error">工具加载失败，请刷新页面重试。</p>
      <v-button variant="outline" @click="reloadTool">刷新重试</v-button>
    </div>

    <div v-else-if="config" class="tool-grid">
      <v-card class="panel">
        <div class="space-y-4">
          <div class="panel-header">
            <h2>输入参数</h2>
            <span class="panel-meta">{{ config.fields.length }} 项</span>
          </div>
          <label v-for="(field, i) in config.fields" :key="i" class="flex flex-col gap-1.5 text-sm">
            <span>{{ field.label }}</span>
            <v-select
              v-if="field.options"
              :model-value="values[i]"
              :options="field.options.map((o) => ({ label: o, value: o }))"
              @update:model-value="updateSelect(i, $event)"
            />
            <v-input
              v-else-if="field.type === 'password'"
              v-model="values[i]"
              type="password"
              :aria-label="field.label"
              autocomplete="off"
            />
            <v-textarea v-else v-model="values[i]" spellcheck="false" :aria-label="field.label" />
          </label>
          <div class="actions">
            <v-button
              v-for="(a, i) in config.actions"
              :key="i"
              variant="primary"
              :disabled="busy"
              @click="run(i)"
            >
              {{ busy ? '处理中…' : a.label }}
            </v-button>
            <v-button variant="outline" :disabled="busy" @click="resetSample">重置示例</v-button>
            <v-button variant="ghost" :disabled="busy" @click="clearOutput">清空</v-button>
          </div>
          <p v-if="error" role="alert" class="error">{{ error }}</p>
        </div>
      </v-card>

      <v-card class="panel">
        <div class="space-y-4">
          <div class="result-title">
            <h2>输出结果</h2>
            <div class="actions">
              <v-button
                v-if="config.preview === 'svg' && output"
                variant="outline"
                size="sm"
                @click="download"
              >
                下载 SVG
              </v-button>
              <v-button variant="outline" size="sm" :disabled="!output" @click="copy">
                {{ copied ? '已复制' : '复制结果' }}
              </v-button>
            </div>
          </div>
          <div
            v-if="colorPreview"
            aria-label="颜色预览"
            class="color-preview-swatch"
            :style="{ backgroundColor: colorPreview }"
          />
          <div v-if="emojiRows.length" class="actions">
            <v-button
              v-for="item in emojiRows"
              :key="item.emoji"
              variant="outline"
              size="sm"
              :aria-label="`复制 ${item.name}`"
              @click="copyValue(item.emoji, item.emoji)"
            >
              {{ item.emoji }} {{ copiedKey === item.emoji ? '已复制' : item.name }}
            </v-button>
          </div>
          <div v-for="[key, value] in objectRows" :key="key" class="output-row">
            <div class="output-row-head">
              <strong>{{ key }}</strong>
              <v-button variant="ghost" size="sm" @click="copyValue(value, key)">
                {{ copiedKey === key ? '已复制' : `复制 ${key}` }}
              </v-button>
            </div>
            <pre>{{ value }}</pre>
          </div>
          <p v-if="listStats" aria-label="列表统计" class="text-xs">{{ listStats }}</p>
          <v-textarea :model-value="output" readonly aria-label="输出结果" class="output" />
          <iframe v-if="config.preview && output" :srcdoc="output" sandbox="" title="安全预览" />
        </div>
      </v-card>
    </div>

    <special-panel v-else :key="tool.slug" :slug="tool.slug" />
  </template>
  <p v-else class="empty">工具不存在。请返回首页选择。</p>
</template>
