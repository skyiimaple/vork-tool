<script setup lang="ts">
import { computed, ref, watch } from 'vue'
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
  if (!current) return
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

function copyValue(value: string) {
  void navigator.clipboard.writeText(value)
}

async function copy() {
  await navigator.clipboard.writeText(output.value)
  copied.value = true
  setTimeout(() => (copied.value = false), 1200)
}

function updateSelect(index: number, val: SelectValue) {
  values.value[index] = String(val)
}
</script>

<template>
  <router-link to="/" aria-label="返回工具箱" class="tool-back text-sm">
    <v-icon name="arrow-left" :size="16" />
    返回工具箱
  </router-link>

  <template v-if="tool">
    <section class="tool-heading">
      <span class="category">{{ tool.category }}</span>
      <h1>{{ tool.name }}</h1>
      <p>{{ tool.description }}</p>
    </section>

    <p v-if="loading" role="status">正在加载工具…</p>
    <div v-else-if="loadError" class="panel">
      <p role="alert" class="error">工具加载失败，请刷新页面重试。</p>
      <v-button variant="outline" @click="reloadTool">刷新重试</v-button>
    </div>

    <div v-else-if="config" class="tool-grid">
      <v-card class="panel">
        <div class="space-y-4">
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
            <v-button variant="outline" @click="clearOutput">清空</v-button>
          </div>
          <p v-if="error" role="alert" class="error">{{ error }}</p>
        </div>
      </v-card>

      <v-card class="panel">
        <div class="space-y-4">
          <div class="result-title">
            <h2>输出结果</h2>
            <v-button variant="outline" :disabled="!output" @click="copy">
              {{ copied ? '已复制' : '复制结果' }}
            </v-button>
          </div>
          <div
            v-if="colorPreview"
            aria-label="颜色预览"
            :style="{
              backgroundColor: colorPreview,
              height: '80px',
              borderRadius: '8px',
              marginBottom: '16px',
            }"
          />
          <v-button v-if="config.preview === 'svg' && output" variant="outline" @click="download">
            下载 SVG
          </v-button>
          <div v-if="emojiRows.length" class="actions">
            <v-button
              v-for="item in emojiRows"
              :key="item.emoji"
              variant="outline"
              :aria-label="`复制 ${item.name}`"
              @click="copyValue(item.emoji)"
            >
              {{ item.emoji }} {{ item.name }}
            </v-button>
          </div>
          <div v-for="[key, value] in objectRows" :key="key" class="output-row">
            <strong>{{ key }}</strong>
            <pre>{{ value }}</pre>
            <v-button variant="outline" @click="copyValue(value)">复制 {{ key }}</v-button>
          </div>
          <p v-if="listStats" aria-label="列表统计">{{ listStats }}</p>
          <v-textarea :model-value="output" readonly aria-label="输出结果" class="output" />
          <iframe v-if="config.preview && output" :srcdoc="output" sandbox="" title="安全预览" />
        </div>
      </v-card>
    </div>

    <special-panel v-else :key="tool.slug" :slug="tool.slug" />
  </template>
  <p v-else>工具不存在。请返回首页选择。</p>
</template>
