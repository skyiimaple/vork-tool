<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import {
  VButton,
  VCollapsible,
  VInput,
  VModal,
  VSelect,
  VTextarea,
  type SelectValue,
} from 'vork-ui'
import { runAgentTurn } from './features/agent/agent'
import {
  appendMessage,
  clearMessages,
  listMessages,
  readSettings,
  writeSettings,
} from './features/agent/storage'
import type { ChatMessage } from './features/agent/types'

const opener = document.activeElement
onUnmounted(() => {
  if (opener instanceof HTMLElement) queueMicrotask(() => opener.focus())
})

const emit = defineEmits<{ close: [] }>()
const settings = ref(readSettings())
const messages = ref<ChatMessage[]>([])
const input = ref('')
const busy = ref(false)
const error = ref('')
let controller: AbortController | undefined

watch(settings, (v) => writeSettings(v), { deep: true })

onMounted(async () => {
  try {
    messages.value = await listMessages()
  } catch (e) {
    error.value = String(e)
  }
})

onUnmounted(() => controller?.abort())

async function send() {
  if (!input.value.trim() || busy.value) return
  busy.value = true
  error.value = ''
  controller = new AbortController()
  const text = input.value
  input.value = ''
  try {
    await runAgentTurn({
      history: messages.value,
      userText: text,
      settings: settings.value,
      signal: controller.signal,
      onMessage: (m) => {
        const i = messages.value.findIndex((v) => v.id === m.id)
        if (i < 0) messages.value.push(m)
        else messages.value[i] = m
        void appendMessage(m).catch((e) => (error.value = String(e)))
      },
    })
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    busy.value = false
  }
}

async function clear() {
  controller?.abort()
  await clearMessages()
  messages.value = []
}

function updateProvider(value: SelectValue) {
  if (value === 'deepseek' || value === 'glm') {
    settings.value.provider = value
  }
}
</script>

<template>
  <v-modal
    :open="true"
    size="lg"
    content-class="agent-modal"
    title="AI 助手"
    description="浏览器直接连接 DeepSeek 或 GLM，支持站内工具调用。"
    @update:open="(value) => !value && emit('close')"
  >
    <div class="flex max-h-[68dvh] flex-col gap-4">
      <div
        class="agent-scroll min-h-0 flex-1 space-y-3 overflow-y-auto pr-1"
        tabindex="0"
        aria-label="聊天与模型设置"
      >
        <v-collapsible title="模型与 API 设置">
          <div class="space-y-3 pt-2">
            <label class="flex flex-col gap-1.5 text-sm">
              服务商
              <v-select
                :model-value="settings.provider"
                :options="[
                  { label: 'DeepSeek', value: 'deepseek' },
                  { label: '智谱 GLM', value: 'glm' },
                ]"
                @update:model-value="updateProvider"
              />
            </label>
            <label class="flex flex-col gap-1.5 text-sm">
              模型
              <v-input v-model="settings.models[settings.provider]" />
            </label>
            <label class="flex flex-col gap-1.5 text-sm">
              API Key
              <v-input
                v-model="settings.keys[settings.provider]"
                type="password"
                autocomplete="off"
              />
            </label>
            <p class="text-xs" style="color: var(--vk-text-muted)">
              浏览器直接请求所选模型，API Key 保存在本机。聊天记录保存在 IndexedDB。
            </p>
          </div>
        </v-collapsible>

        <div class="messages space-y-2" aria-live="polite">
          <p v-if="!messages.length" class="text-sm" style="color: var(--vk-text-muted)">
            可以直接提问，也可以让助手调用站内工具处理数据。
          </p>
          <article v-for="message in messages" :key="message.id" class="message">
            <strong>
              {{
                message.role === 'user'
                  ? '你'
                  : message.role === 'tool'
                    ? `工具 ${message.toolName}`
                    : '助手'
              }}
            </strong>
            <p style="white-space: pre-wrap">{{ message.content }}</p>
            <small>
              {{
                message.status === 'streaming'
                  ? '生成中…'
                  : message.status === 'interrupted'
                    ? '已中断'
                    : ''
              }}
            </small>
          </article>
        </div>
        <p v-if="error" role="alert" class="error">{{ error }}</p>
      </div>

      <div class="agent-composer space-y-2">
        <label class="flex flex-col gap-1.5 text-sm">
          消息
          <v-textarea
            v-model="input"
            :rows="3"
            :maxlength="4000"
            placeholder="输入消息，Ctrl / Cmd + Enter 发送"
            @keydown.enter.ctrl.prevent="send"
            @keydown.enter.meta.prevent="send"
          />
        </label>
        <div class="actions">
          <v-button variant="primary" :disabled="busy || !input.trim()" @click="send"
            >发送</v-button
          >
          <v-button v-if="busy" variant="outline" @click="controller?.abort()">停止</v-button>
          <v-button variant="outline" @click="clear">清空记录</v-button>
        </div>
      </div>
    </div>
  </v-modal>
</template>
