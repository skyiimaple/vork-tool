<script setup lang="ts">
import axios from 'axios'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  VButton,
  VCard,
  VCheckbox,
  VFileDropzone,
  VInput,
  VSelect,
  VTextarea,
  type SelectValue,
} from 'vork-ui'
import { sanitizeEditorHtml } from '@/browser/parity-html-editor'
import { apiUrl, readEnvelope } from './features/api'
import { getHttpProxyStatus, sendHttpRequest } from './features/http/client'
import type { HttpMethod } from './features/http/types'
import JevPlayground from './jev-playground.vue'
import type { RuntimeLanguage } from './tools/runtime-playground-protocol'
import { RuntimeRunner } from './tools/runtime-playground-runner'

const editor = ref<HTMLDivElement>()
function edit(command: string) {
  document.execCommand(command, false)
  if (editor.value) output.value = sanitizeEditorHtml(editor.value.innerHTML)
}
const props = defineProps<{ slug: string }>()
const input = ref('')
const output = ref('')
const error = ref('')
const busy = ref(false)
const controller = ref<AbortController>()
const method = ref<HttpMethod>('GET')
const headers = ref('{}')
const body = ref('')
const proxyStatus = ref('正在检查代理…')
const dnsType = ref('A')
const language = ref<RuntimeLanguage>('javascript')
const code = ref('console.log("Hello, Vork!");')
const runner = new RuntimeRunner()
let ticks: ReturnType<typeof setInterval> | undefined
const elapsed = ref(0)
const running = ref(false)
let start = 0
const elapsedDisplay = computed(() => {
  const ms = elapsed.value
  return `${String(Math.floor(ms / 60000)).padStart(2, '0')}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}.${String(Math.floor(ms % 1000)).padStart(3, '0')}`
})
const video = ref<HTMLVideoElement>()
const canvas = ref<HTMLCanvasElement>()
let stream: MediaStream | undefined
let recorder: MediaRecorder | undefined
let recordingTimer: ReturnType<typeof setTimeout> | undefined
const recorded = ref('')
const recording = ref(false)
const members = ref('')
const products = ref('')
const weeklyProjects = ref<Array<{ key: string; name: string }>>([])
const selectedMembers = ref<string[]>([])
const selectedProducts = ref<string[]>([])
const newProject = ref('')
const newProjectKey = ref('')
function stopRuntime() {
  runner.stop()
  busy.value = false
}
function importEditorHtml() {
  output.value = sanitizeEditorHtml(input.value)
  if (editor.value) editor.value.innerHTML = output.value
}
async function task(fn: () => Promise<unknown>) {
  controller.value?.abort()
  controller.value = new AbortController()
  busy.value = true
  error.value = ''
  try {
    let data = await fn()
    if (data && typeof data === 'object' && 'ok' in data) {
      const result = data as { ok: boolean; value?: unknown; error?: string }
      if (!result.ok) throw new Error(result.error)
      data = result.value
    }
    output.value = typeof data === 'string' ? data : JSON.stringify(data, null, 2)
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    busy.value = false
  }
}
async function requestApi(url: string) {
  const res = await axios.request({
    url: apiUrl(url),
    method: 'GET',
    signal: controller.value?.signal,
    validateStatus: () => true,
  })
  const envelope = readEnvelope(res.data)
  if (res.status < 200 || res.status >= 300 || !envelope.success) {
    throw new Error(envelope.message || '查询失败')
  }
  return envelope.data
}
function network() {
  return task(() => {
    const mode = props.slug === 'ip-lookup' ? 'ip' : 'dns'
    const query = new URLSearchParams({ mode, input: input.value, type: dnsType.value })
    return requestApi(`/api/v1/network/lookup?${query}`)
  })
}
function publicLookup() {
  return task(() => {
    const mode: Record<string, string> = {
      'rdap-lookup': 'rdap',
      'http-headers': 'headers',
      'github-lookup': 'github',
      'npm-lookup': 'npm',
    }
    if (!mode[props.slug]) throw new Error('当前工具不支持网络查询')
    return requestApi(
      `/api/v1/network/public-tools?${new URLSearchParams({ mode: mode[props.slug]!, input: input.value })}`,
    )
  })
}
function sendHttp() {
  return task(async () => {
    const parsed: unknown = JSON.parse(headers.value)
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      Array.isArray(parsed) ||
      !Object.values(parsed).every((v) => typeof v === 'string')
    )
      throw new Error('请求头必须是字符串键值 JSON 对象')
    return sendHttpRequest(
      {
        url: input.value,
        method: method.value,
        headers: parsed as Record<string, string>,
        ...(method.value === 'GET' || method.value === 'HEAD' ? {} : { body: body.value }),
      },
      controller.value?.signal,
    )
  })
}
function runCode() {
  output.value = ''
  error.value = ''
  busy.value = true
  runner.run(language.value, code.value, (event) => {
    if (event.type === 'stdout' || event.type === 'stderr') output.value += event.text + '\n'
    if (event.type === 'error') {
      error.value = event.error
      busy.value = false
    }
    if (event.type === 'done') busy.value = false
  })
}
function copyOutput() {
  void navigator.clipboard.writeText(output.value)
}
function resetTimer() {
  clearInterval(ticks)
  running.value = false
  elapsed.value = 0
}
function toggleTimer() {
  if (running.value) {
    clearInterval(ticks)
    running.value = false
  } else {
    start = performance.now() - elapsed.value
    running.value = true
    ticks = setInterval(() => (elapsed.value = performance.now() - start), 16)
  }
}
async function handleDropFiles(files: File[]) {
  const file = files[0]
  if (!file) return
  await task(async () =>
    props.slug === 'base64-file'
      ? (await import('@/browser/parity-file-base64')).fileToBase64(file)
      : (await import('@/browser/parity-pdf-signature')).inspectPdfSignatures(file),
  )
}
function updateMethod(val: SelectValue) {
  method.value = String(val) as HttpMethod
}
function updateLanguage(val: SelectValue) {
  language.value = String(val) as RuntimeLanguage
}
function updateDnsType(val: SelectValue) {
  dnsType.value = String(val)
}
async function startCamera() {
  await task(async () => {
    stream?.getTracks().forEach((t) => t.stop())
    stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
    if (video.value) {
      video.value.srcObject = stream
      await video.value.play()
    }
    return '摄像头已启动'
  })
}
function stopCamera() {
  clearTimeout(recordingTimer)
  if (recorder?.state === 'recording') recorder.stop()
  stream?.getTracks().forEach((t) => t.stop())
  stream = undefined
  if (video.value) video.value.srcObject = null
}
function photo() {
  const v = video.value
  const c = canvas.value
  if (!v || !c || !stream) return
  c.width = v.videoWidth
  c.height = v.videoHeight
  c.getContext('2d')?.drawImage(v, 0, 0)
  output.value = c.toDataURL('image/png')
}
function record() {
  if (!stream) return
  if (recording.value) {
    recorder?.stop()
    return
  }
  const chunks: Blob[] = []
  recorder = new MediaRecorder(stream)
  recorder.ondataavailable = (e) => chunks.push(e.data)
  recorder.onstop = () => {
    clearTimeout(recordingTimer)
    if (recorded.value) URL.revokeObjectURL(recorded.value)
    recorded.value = URL.createObjectURL(
      new Blob(chunks, { type: recorder?.mimeType || 'video/webm' }),
    )
    recording.value = false
  }
  recorder.start()
  recording.value = true
  recordingTimer = setTimeout(() => {
    if (recorder?.state === 'recording') recorder.stop()
  }, 30_000)
}
function key(e: KeyboardEvent) {
  if (props.slug === 'keycode')
    output.value = JSON.stringify(
      {
        key: e.key,
        code: e.code,
        keyCode: e.keyCode,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        shiftKey: e.shiftKey,
        altKey: e.altKey,
      },
      null,
      2,
    )
}
async function weekly() {
  return task(async () => {
    const m = await import('@/browser/weekly-report')
    const rows = m.parseWeeklyRows(input.value)
    if (!rows.ok) throw new Error(rows.error)
    return m.generateWeeklyReport(
      rows.value,
      selectedProducts.value,
      selectedMembers.value,
      Object.fromEntries(weeklyProjects.value.map((p) => [p.key, p.name])),
    )
  })
}
async function addProject() {
  const m = await import('@/browser/weekly-projects')
  if (!newProject.value.trim() || !newProjectKey.value.trim()) {
    error.value = '请填写项目代号和名称'
    return
  }
  if (weeklyProjects.value.some((p) => p.key === newProjectKey.value.trim())) {
    error.value = '项目代号已存在'
    return
  }
  const p = { key: newProjectKey.value.trim(), name: newProject.value.trim() }
  weeklyProjects.value.push(p)
  const defaults = (await import('@/browser/weekly-report')).productMap
  m.writeWeeklyProjects(weeklyProjects.value.filter((v) => !(v.key in defaults)))
  selectedProducts.value.push(p.key)
  newProject.value = ''
  newProjectKey.value = ''
  error.value = ''
}
onMounted(async () => {
  window.addEventListener('keydown', key)
  if (props.slug === 'http')
    try {
      const s = await getHttpProxyStatus()
      proxyStatus.value = s.available ? `代理可用 · 超时 ${s.timeoutMs}ms` : '代理不可用'
    } catch (e) {
      proxyStatus.value = String(e)
    }
  if (props.slug === 'weekly-report') {
    const m = await import('@/browser/weekly-members')
    members.value = m.readWeeklyMembers().join('\n')
    selectedMembers.value = m.readWeeklyMembers()
    const p = await import('@/browser/weekly-projects')
    const defaults = (await import('@/browser/weekly-report')).productMap
    weeklyProjects.value = [
      ...Object.entries(defaults).map(([key, name]) => ({ key, name })),
      ...p.readWeeklyProjects(),
    ]
    selectedProducts.value = weeklyProjects.value.map((v) => v.key)
    products.value = Object.keys(defaults).join(',')
  }
})
onUnmounted(() => {
  controller.value?.abort()
  runner.dispose()
  clearInterval(ticks)
  stopCamera()
  window.removeEventListener('keydown', key)
  if (recorded.value) URL.revokeObjectURL(recorded.value)
})
watch(
  language,
  (v) =>
    (code.value = v === 'javascript' ? 'console.log("Hello, Vork!");' : 'print("Hello, Vork!")'),
)
</script>

<template>
  <jev-playground v-if="slug === 'jev'" />
  <div v-else class="tool-grid">
    <v-card class="panel">
      <div class="space-y-4">
        <template v-if="slug === 'http'">
          <p>{{ proxyStatus }}</p>
          <label class="flex flex-col gap-1.5 text-sm">
            方法
            <v-select
              :model-value="method"
              :options="
                ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].map((m) => ({
                  label: m,
                  value: m,
                }))
              "
              @update:model-value="updateMethod"
            />
          </label>
          <label class="flex flex-col gap-1.5 text-sm">
            URL
            <v-input v-model="input" type="url" placeholder="https://example.com" />
          </label>
          <label class="flex flex-col gap-1.5 text-sm">
            请求头 JSON
            <v-textarea v-model="headers" />
          </label>
          <label v-if="method !== 'GET' && method !== 'HEAD'" class="flex flex-col gap-1.5 text-sm">
            请求体
            <v-textarea v-model="body" />
          </label>
          <v-button variant="primary" :disabled="busy" @click="sendHttp">发送请求</v-button>
        </template>

        <template v-else-if="slug === 'html-editor'">
          <div class="actions">
            <v-button variant="outline" @click="edit('bold')">粗体</v-button>
            <v-button variant="outline" @click="edit('italic')">斜体</v-button>
            <v-button variant="outline" @click="edit('insertUnorderedList')">列表</v-button>
          </div>
          <div
            ref="editor"
            contenteditable="true"
            role="textbox"
            aria-label="富文本编辑器"
            class="rich-editor"
            @input="output = sanitizeEditorHtml(editor?.innerHTML || '')"
          >
            在这里编辑富文本
          </div>
          <label class="flex flex-col gap-1.5 text-sm">
            HTML 源码
            <v-textarea v-model="input" />
          </label>
          <v-button variant="primary" @click="importEditorHtml">导入 HTML</v-button>
        </template>

        <template v-else-if="slug === 'runtime-playground'">
          <label class="flex flex-col gap-1.5 text-sm">
            语言
            <v-select
              :model-value="language"
              :options="[
                { label: 'JavaScript', value: 'javascript' },
                { label: 'Python', value: 'python' },
              ]"
              @update:model-value="updateLanguage"
            />
          </label>
          <label class="flex flex-col gap-1.5 text-sm">
            代码
            <v-textarea v-model="code" spellcheck="false" :rows="12" mono />
          </label>
          <div class="actions">
            <v-button variant="primary" :disabled="busy" @click="runCode">运行</v-button>
            <v-button variant="outline" @click="stopRuntime">停止</v-button>
          </div>
        </template>

        <template v-else-if="slug === 'base64-file' || slug === 'pdf-signature'">
          <v-file-dropzone
            :accept="slug === 'pdf-signature' ? '.pdf' : undefined"
            title="选择本地文件"
            hint="文件仅在本地浏览器处理，不会上传"
            @select="handleDropFiles"
            @error="error = $event"
          />
          <p v-if="slug === 'pdf-signature'">
            本地查看 PDF 嵌入证书，不验证签名有效性。文件不上传。
          </p>
          <a v-if="slug === 'base64-file' && output" :href="output" download="decoded-file">
            下载文件
          </a>
        </template>

        <template v-else-if="slug === 'stopwatch'">
          <p style="font: 40px monospace">{{ elapsedDisplay }}</p>
          <div class="actions">
            <v-button variant="primary" @click="toggleTimer">{{
              running ? '暂停' : '开始'
            }}</v-button>
            <v-button variant="outline" @click="resetTimer">重置</v-button>
          </div>
        </template>

        <template v-else-if="slug === 'camera-recorder'">
          <video ref="video" autoplay muted playsinline />
          <canvas ref="canvas" />
          <div class="actions">
            <v-button variant="primary" @click="startCamera">启动摄像头</v-button>
            <v-button variant="outline" @click="photo">拍照</v-button>
            <v-button variant="outline" @click="record">
              {{ recording ? '停止录像' : '开始录像' }}
            </v-button>
            <v-button variant="outline" @click="stopCamera">关闭摄像头</v-button>
          </div>
          <a v-if="output.startsWith('data:image')" :href="output" download="photo.png">下载照片</a>
          <video v-if="recorded" :src="recorded" controls />
          <a v-if="recorded" :href="recorded" download="recording.webm">下载录像</a>
        </template>

        <template v-else-if="slug === 'keycode'">
          <p>点击页面后按下任意按键，查看事件信息。</p>
        </template>

        <template v-else-if="slug === 'weekly-report'">
          <label class="flex flex-col gap-1.5 text-sm">
            成员（每行一个）
            <v-textarea
              v-model="members"
              @blur="
                async () => {
                  const m = await import('@/browser/weekly-members')
                  m.writeWeeklyMembers(members.split('\n').filter(Boolean))
                  selectedMembers = members.split('\n').filter(Boolean)
                }
              "
            />
          </label>
          <div class="flex flex-wrap gap-3">
            <v-checkbox
              v-for="member in members.split('\n').filter(Boolean)"
              :key="member"
              :model-value="selectedMembers.includes(member)"
              :label="member"
              @update:model-value="
                (value) =>
                  (selectedMembers = value
                    ? [...selectedMembers, member]
                    : selectedMembers.filter((v) => v !== member))
              "
            />
          </div>
          <div class="flex flex-wrap gap-3">
            <v-checkbox
              v-for="p in weeklyProjects"
              :key="p.key"
              :model-value="selectedProducts.includes(p.key)"
              :label="p.name"
              @update:model-value="
                (value) =>
                  (selectedProducts = value
                    ? [...selectedProducts, p.key]
                    : selectedProducts.filter((v) => v !== p.key))
              "
            />
          </div>
          <label class="flex flex-col gap-1.5 text-sm">
            项目代号
            <v-input v-model="newProjectKey" placeholder="与表格中的产品代号一致" />
          </label>
          <label class="flex flex-col gap-1.5 text-sm">
            项目名称
            <v-input v-model="newProject" />
          </label>
          <v-button variant="outline" @click="addProject">添加项目</v-button>
          <label class="flex flex-col gap-1.5 text-sm" style="margin-top: 18px">
            粘贴周报表格（12 列，Tab 分隔）
            <v-textarea v-model="input" />
          </label>
          <v-button variant="primary" :disabled="busy" @click="weekly">生成周报</v-button>
        </template>

        <template
          v-else-if="
            [
              'ip-lookup',
              'dns-lookup',
              'rdap-lookup',
              'http-headers',
              'github-lookup',
              'npm-lookup',
            ].includes(slug)
          "
        >
          <label class="flex flex-col gap-1.5 text-sm">
            {{
              slug === 'ip-lookup'
                ? 'IP 地址（留空查询本机）'
                : slug === 'dns-lookup'
                  ? '域名'
                  : slug === 'github-lookup'
                    ? 'GitHub owner/repository'
                    : slug === 'npm-lookup'
                      ? 'npm 包名'
                      : slug === 'http-headers'
                        ? 'HTTPS URL'
                        : '域名'
            }}
            <v-input
              v-model="input"
              @keydown.enter="
                slug === 'ip-lookup' || slug === 'dns-lookup' ? network() : publicLookup()
              "
            />
          </label>
          <label v-if="slug === 'dns-lookup'" class="flex flex-col gap-1.5 text-sm">
            记录类型
            <v-select
              :model-value="dnsType"
              :options="
                ['A', 'AAAA', 'MX', 'TXT', 'NS', 'CNAME', 'SOA', 'CAA'].map((t) => ({
                  label: t,
                  value: t,
                }))
              "
              @update:model-value="updateDnsType"
            />
          </label>
          <v-button
            variant="primary"
            :disabled="busy"
            @click="slug === 'ip-lookup' || slug === 'dns-lookup' ? network() : publicLookup()"
          >
            查询
          </v-button>
        </template>

        <p v-else role="alert" class="error">该工具面板未正确加载，请返回首页重试。</p>
        <p v-if="busy">处理中…</p>
        <p v-if="error" role="alert" class="error">{{ error }}</p>
        <v-button
          v-if="busy && slug !== 'runtime-playground'"
          variant="outline"
          @click="controller?.abort()"
        >
          取消
        </v-button>
      </div>
    </v-card>

    <v-card class="panel">
      <div class="space-y-4">
        <div class="result-title">
          <h2>输出结果</h2>
          <v-button variant="outline" :disabled="!output" @click="copyOutput">复制</v-button>
        </div>
        <v-textarea class="output" :model-value="output" readonly aria-label="输出结果" />
        <iframe
          v-if="slug === 'html-editor' && output"
          :srcdoc="output"
          sandbox=""
          title="安全预览"
        />
      </div>
    </v-card>
  </div>
</template>
