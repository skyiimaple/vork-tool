<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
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
import { evaluateJev, type JevAnswer, type JevResponse } from './features/jev/client'
import { readJevImages, type JevImage } from './features/jev/images'
import {
  defaultQuestions,
  newQuestion,
  parseQuestions,
  serializeQuestions,
  type QuestionType,
} from './features/jev/playground'
import { buildJevRequest, type StateMode } from './features/jev/request'
import { clearJevApiKey, readJevApiKey, writeJevApiKey } from './features/jev/storage'

const state = ref('客户说：支付集成已连续三天失败，请尽快协助。')
const stateMode = ref<StateMode>('文本')
const drafts = ref(defaultQuestions())
const advanced = ref(false)
const json = ref('')
const previewOpen = ref(false)
const rawOpen = ref(false)
const images = ref<JevImage[]>([])
const result = ref<JevResponse | null>(null)
const busy = ref(false)
const error = ref('')
const key = ref(readJevApiKey())
const remember = ref(Boolean(key.value))
const showKey = ref(false)
const copied = ref(false)
let request: AbortController | undefined
let generation = 0
let copyTimer: ReturnType<typeof setTimeout> | undefined
const types: QuestionType[] = ['noul', 'choice', 'score']
const requestState = computed(() => {
  try {
    const built = buildJevRequest(
      state.value,
      stateMode.value,
      advanced.value ? json.value : serializeQuestions(drafts.value),
      images.value,
    )
    return built.ok ? { value: built.value, error: '' } : { value: null, error: built.error }
  } catch (e) {
    return { value: null, error: e instanceof Error ? e.message : '问题格式无效' }
  }
})
const preview = computed(() =>
  requestState.value.value ? JSON.stringify(requestState.value.value, null, 2) : '',
)
watch(
  [state, stateMode, drafts, json, images],
  () => {
    generation++
    request?.abort()
    busy.value = false
    result.value = null
    error.value = ''
  },
  { deep: true },
)
onUnmounted(() => {
  generation++
  request?.abort()
  clearTimeout(copyTimer)
})
function toggleEditor() {
  try {
    if (advanced.value) drafts.value = parseQuestions(json.value)
    else json.value = serializeQuestions(drafts.value)
    advanced.value = !advanced.value
    error.value = ''
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'JSON 格式无效'
  }
}
function addQuestion(type: QuestionType) {
  const used = new Set(drafts.value.map((q) => q.id))
  let n = 1
  while (used.has(`${type}_${n}`)) n++
  drafts.value.push(newQuestion(type, `${type}_${n}`))
}
function addOption(index: number) {
  const q = drafts.value[index]!
  let n = 1
  while (q.options.some((o) => o.id === `option_${n}`)) n++
  q.options.push({ id: `option_${n}`, description: '' })
}
async function handleDropImages(files: File[]) {
  try {
    images.value.push(...(await readJevImages(files, images.value)))
  } catch (e) {
    error.value = e instanceof Error ? e.message : '图片读取失败'
  }
}
function updateStateMode(val: SelectValue) {
  stateMode.value = String(val) as StateMode
}
function updateQuestionType(index: number, val: SelectValue) {
  const q = drafts.value[index]
  if (q) q.type = String(val) as QuestionType
}
async function evaluate(ownKey = false) {
  if (busy.value) return
  const built = requestState.value
  if (!built.value) {
    error.value = built.error
    return
  }
  if (ownKey && !key.value.trim()) {
    error.value = '请填写自己的 Jev API Key'
    return
  }
  request = new AbortController()
  const current = ++generation
  busy.value = true
  error.value = ''
  result.value = null
  try {
    if (ownKey) {
      if (remember.value) writeJevApiKey(key.value)
      else clearJevApiKey()
    }
    const response = await evaluateJev(ownKey ? key.value.trim() : '', built.value, request.signal)
    if (current === generation) result.value = response
  } catch (e) {
    if (current === generation && !request.signal.aborted) {
      showKey.value = true
      error.value = e instanceof Error ? e.message : 'Jev 请求失败'
    }
  } finally {
    if (current === generation) busy.value = false
  }
}
function cancel() {
  generation++
  request?.abort()
  busy.value = false
}
function percent(value: number | undefined) {
  return Number.isFinite(value) ? `${Math.round(Math.max(0, Math.min(1, value!)) * 100)}%` : '—'
}
function answerValue(answer: JevAnswer) {
  if (answer.type === 'noul') return percent(answer.noul)
  if (answer.type === 'choice') return answer.choice ?? '—'
  return answer.score === undefined ? '—' : String(answer.score)
}
function probabilityRows(id: string, answer: JevAnswer) {
  const criteria = requestState.value.value?.questions[id]?.criteria
  return Object.entries(answer.probabilities || {}).map(([option, probability]) => ({
    id: option,
    label:
      answer.legend?.[option] ??
      (Array.isArray(criteria) ? String(criteria[Number(option)] ?? option) : option),
    probability,
  }))
}
async function copyResult() {
  try {
    await navigator.clipboard.writeText(JSON.stringify(result.value, null, 2))
    copied.value = true
    clearTimeout(copyTimer)
    copyTimer = setTimeout(() => (copied.value = false), 2000)
  } catch {
    error.value = '复制失败，请展开原始响应后手动复制'
  }
}
</script>

<template>
  <div class="jev-playground">
    <v-card class="panel jev-key-status">
      <p>默认使用服务器配置的 Key，无需填写。</p>
      <div v-if="showKey" class="jev-key-fallback">
        <p>调用失败，可填写自己的 Key 重试。</p>
        <label class="flex flex-col gap-1.5 text-sm">
          Jev API Key
          <v-input id="jev-own-key" v-model="key" type="password" autocomplete="off" />
        </label>
        <div class="jev-remember">
          <v-checkbox id="jev-remember" v-model="remember" label="记住我的 Key（仅存储在本机）" />
        </div>
        <v-button variant="outline" :disabled="busy || !key.trim()" @click="evaluate(true)">
          使用自己的 Key 重试
        </v-button>
      </div>
    </v-card>

    <v-card class="panel jev-editor">
      <div class="space-y-4">
        <div class="jev-state-mode">
          <label class="flex flex-col gap-1.5 text-sm" for="jev-state-mode">
            state 格式
            <v-select
              id="jev-state-mode"
              :model-value="stateMode"
              :options="[
                { label: '文本', value: '文本' },
                { label: 'JSON', value: 'JSON' },
              ]"
              @update:model-value="updateStateMode"
            />
          </label>
        </div>

        <div class="jev-field">
          <label class="text-sm" for="jev-state">state 内容</label>
          <v-textarea id="jev-state" v-model="state" :rows="5" />
        </div>

        <section class="jev-images" aria-label="图片附件">
          <span class="text-sm font-medium">图片附件（可选）</span>
          <v-file-dropzone
            accept="image/png,image/jpeg"
            multiple
            title="选择或拖拽 PNG / JPEG 图片"
            hint="PNG / JPEG，单张不超过 64 KiB，最多 4 张，总大小不超过 128 KiB。"
            @select="handleDropImages"
            @error="error = $event"
          />
          <div v-if="images.length" class="jev-image-list">
            <div v-for="(image, i) in images" :key="image.id" class="jev-image">
              <img
                :src="`data:image/${image.asset.format};base64,${image.asset.data_base64}`"
                :alt="image.name"
              />
              <span>{{ image.name }}</span>
              <v-button
                variant="outline"
                size="sm"
                :aria-label="`移除图片 ${image.name}`"
                @click="images.splice(i, 1)"
              >
                移除
              </v-button>
            </div>
          </div>
        </section>

        <section class="jev-questions" aria-labelledby="jev-questions-title">
          <div class="jev-section-heading">
            <div>
              <h2 id="jev-questions-title">问题</h2>
              <p class="jev-hint">为同一段 state 添加一个或多个判断问题。</p>
            </div>
            <v-button variant="outline" :aria-pressed="advanced" @click="toggleEditor">
              {{ advanced ? '返回可视化编辑' : '高级：编辑 JSON' }}
            </v-button>
          </div>
          <div v-if="advanced" class="jev-field">
            <label class="text-sm" for="jev-questions-json">问题 JSON</label>
            <v-textarea id="jev-questions-json" v-model="json" class="jev-json" :rows="16" mono />
          </div>
          <template v-else>
            <article v-for="(question, i) in drafts" :key="question.key" class="jev-question">
              <div class="jev-question-top">
                <div class="jev-field">
                  <label class="text-sm" :for="`q-id-${question.key}`">问题 ID {{ i + 1 }}</label>
                  <v-input :id="`q-id-${question.key}`" v-model="question.id" />
                </div>
                <div class="jev-field">
                  <label class="text-sm" :for="`q-type-${question.key}`"
                    >问题类型 {{ i + 1 }}</label
                  >
                  <v-select
                    :id="`q-type-${question.key}`"
                    :model-value="question.type"
                    :options="[
                      { label: 'Noul · 是/否', value: 'noul' },
                      { label: 'Choice · 选择', value: 'choice' },
                      { label: 'Score · 评分', value: 'score' },
                    ]"
                    @update:model-value="updateQuestionType(i, $event)"
                  />
                </div>
                <v-button
                  variant="outline"
                  :aria-label="`删除问题 ${i + 1}`"
                  @click="drafts.splice(i, 1)"
                >
                  删除
                </v-button>
              </div>
              <div class="jev-field">
                <label class="text-sm" :for="`q-instructions-${question.key}`">
                  问题指令 {{ i + 1 }}
                </label>
                <v-textarea
                  :id="`q-instructions-${question.key}`"
                  v-model="question.instructions"
                  :rows="3"
                />
              </div>
              <div v-if="question.type === 'choice'" class="jev-criteria">
                <h3>选项</h3>
                <div v-for="(option, j) in question.options" :key="j" class="jev-option">
                  <div class="jev-field">
                    <label class="text-sm" :for="`option-id-${question.key}-${j}`">
                      选项 ID {{ i + 1 }}-{{ j + 1 }}
                    </label>
                    <v-input :id="`option-id-${question.key}-${j}`" v-model="option.id" />
                  </div>
                  <div class="jev-field">
                    <label class="text-sm" :for="`option-desc-${question.key}-${j}`">
                      选项说明 {{ i + 1 }}-{{ j + 1 }}
                    </label>
                    <v-input
                      :id="`option-desc-${question.key}-${j}`"
                      v-model="option.description"
                    />
                  </div>
                  <v-button
                    variant="outline"
                    :disabled="question.options.length <= 2"
                    :aria-label="`移除选项 ${i + 1}-${j + 1}`"
                    @click="question.options.splice(j, 1)"
                  >
                    移除
                  </v-button>
                </div>
                <v-button
                  variant="outline"
                  :disabled="question.options.length >= 255"
                  @click="addOption(i)"
                >
                  添加选项
                </v-button>
              </div>
              <div v-if="question.type === 'score'" class="jev-criteria">
                <h3>评分等级 {{ i + 1 }}</h3>
                <div v-for="(_, j) in question.levels" :key="j" class="jev-level">
                  <v-input v-model="question.levels[j]" :aria-label="`等级 ${i + 1}-${j + 1}`" />
                  <v-button
                    variant="outline"
                    :disabled="question.levels.length <= 2"
                    :aria-label="`移除等级 ${i + 1}-${j + 1}`"
                    @click="question.levels.splice(j, 1)"
                  >
                    移除
                  </v-button>
                </div>
                <v-button
                  variant="outline"
                  :disabled="question.levels.length >= 10"
                  @click="question.levels.push('')"
                >
                  添加等级
                </v-button>
                <p class="jev-hint">每行一个等级，按分数从低到高排列（2–10 级）。</p>
              </div>
            </article>
            <p v-if="!drafts.length" class="jev-hint">添加一个问题，说明你希望 Jev 判断什么。</p>
            <div class="jev-actions">
              <v-button
                v-for="type in types"
                :key="type"
                variant="outline"
                @click="addQuestion(type)"
              >
                添加 {{ type === 'noul' ? 'Noul' : type === 'choice' ? 'Choice' : 'Score' }} 问题
              </v-button>
            </div>
          </template>
        </section>

        <p v-if="error" role="alert" class="error">{{ error }}</p>
        <div class="jev-submit">
          <div class="jev-actions">
            <v-button variant="primary" :disabled="busy" @click="evaluate()">
              {{ busy ? '调用中…' : '调用 Jev' }}
            </v-button>
            <v-button v-if="busy" variant="outline" @click="cancel">取消</v-button>
            <span v-if="busy" role="status">正在等待 Jev 返回结果…</span>
          </div>
          <v-button
            variant="outline"
            :aria-expanded="previewOpen"
            aria-controls="jev-request-preview"
            @click="previewOpen = !previewOpen"
          >
            {{ previewOpen ? '收起' : '展开' }}请求 JSON 预览
          </v-button>
        </div>
        <div v-if="previewOpen" id="jev-request-preview">
          <p v-if="requestState.error" role="alert" class="error">{{ requestState.error }}</p>
          <pre v-else class="jev-code">{{ preview }}</pre>
        </div>
      </div>
    </v-card>

    <v-card v-if="result" class="panel jev-results" aria-live="polite">
      <div class="space-y-4">
        <div class="jev-section-heading">
          <h2>返回结果</h2>
          <p class="jev-hint">
            {{ result.model }} · 输入 {{ result.usage?.input_tokens ?? '—' }} / 输出
            {{ result.usage?.output_tokens ?? '—' }} tokens
          </p>
        </div>
        <div class="jev-answer-grid">
          <article v-for="(answer, id) in result.answers" :key="id" class="jev-answer">
            <div class="jev-answer-heading">
              <h3>
                {{ id }} <span>{{ answer.type.toUpperCase() }}</span>
              </h3>
              <strong>{{ answerValue(answer) }}</strong>
            </div>
            <p v-if="answer.confidence !== undefined">
              置信度 <b>{{ percent(answer.confidence) }}</b>
            </p>
            <div
              v-for="row in probabilityRows(String(id), answer)"
              :key="row.id"
              class="jev-probability"
            >
              <div>
                <span>{{ row.label }}</span>
                <span>{{ percent(row.probability) }}</span>
              </div>
              <div
                class="jev-track"
                role="meter"
                :aria-label="`${row.label} 概率`"
                aria-valuemin="0"
                aria-valuemax="100"
                :aria-valuenow="Math.round(Math.max(0, Math.min(1, row.probability)) * 100)"
              >
                <span :style="{ width: percent(row.probability) }" />
              </div>
            </div>
          </article>
        </div>
        <div class="jev-section-heading">
          <v-button
            variant="outline"
            :aria-expanded="rawOpen"
            aria-controls="jev-raw-response"
            @click="rawOpen = !rawOpen"
          >
            {{ rawOpen ? '收起' : '展开' }}原始响应 JSON
          </v-button>
          <v-button variant="outline" @click="copyResult">
            {{ copied ? '已复制' : '复制结果' }}
          </v-button>
        </div>
        <pre v-if="rawOpen" id="jev-raw-response" class="jev-code">{{
          JSON.stringify(result, null, 2)
        }}</pre>
      </div>
    </v-card>
  </div>
</template>

<style scoped>
.jev-playground {
  display: grid;
  gap: 20px;
}
.jev-playground .panel {
  min-width: 0;
  padding: 24px;
  gap: 20px;
}
.jev-key-status p {
  margin: 0;
  color: var(--muted-foreground);
}
.jev-key-fallback,
.jev-field,
.jev-criteria,
.jev-images {
  display: grid;
  gap: 10px;
  min-width: 0;
}
.jev-state-mode {
  display: grid;
  gap: 8px;
  max-width: 200px;
}
.jev-remember,
.jev-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.jev-section-heading,
.jev-submit {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.jev-section-heading h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 650;
}
.jev-hint {
  color: var(--muted-foreground);
  font-size: 13px;
  margin: 0;
  line-height: 1.6;
}
.jev-questions {
  border-top: 1px solid var(--border);
  padding-top: 22px;
  display: grid;
  gap: 14px;
}
.jev-question {
  padding: 18px;
  border: 1px solid var(--border);
  border-radius: 12px;
  display: grid;
  gap: 18px;
  min-width: 0;
}
.jev-question-top {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 180px auto;
  gap: 12px;
  align-items: end;
}
.jev-option {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 2fr) auto;
  gap: 10px;
  align-items: end;
}
.jev-level {
  display: flex;
  gap: 10px;
  align-items: center;
}
.jev-criteria h3 {
  font-size: 13px;
  font-weight: 600;
}
.jev-criteria > button {
  justify-self: start;
}
.jev-submit {
  padding-top: 20px;
  border-top: 1px solid var(--border);
}
.jev-json,
.jev-code {
  font-family: ui-monospace, monospace;
  font-size: 12px;
  line-height: 1.7;
}
.jev-code {
  background: var(--muted);
  padding: 16px;
  border: 1px solid var(--border);
  border-radius: 8px;
  overflow: auto;
  max-height: 600px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.jev-answer-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.jev-answer {
  border: 1px solid var(--border);
  padding: 18px;
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 14px;
  min-height: 150px;
  min-width: 0;
}
.jev-answer-heading {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: center;
  overflow-wrap: anywhere;
}
.jev-answer-heading h3 {
  font-family: ui-monospace, monospace;
  font-weight: 650;
}
.jev-answer-heading h3 span {
  margin-left: 8px;
  font-family: inherit;
  font-size: 11px;
  color: var(--muted-foreground);
  font-weight: 400;
}
.jev-answer-heading strong {
  font-size: 20px;
  color: var(--primary);
}
.jev-probability > div:first-child {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  margin-bottom: 6px;
  overflow-wrap: anywhere;
}
.jev-track {
  height: 6px;
  border-radius: 6px;
  background: var(--muted);
  overflow: hidden;
}
.jev-track span {
  display: block;
  height: 100%;
  background: var(--primary);
  border-radius: inherit;
}
.jev-image-list {
  display: grid;
  gap: 8px;
}
.jev-image {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.jev-image img {
  width: 56px;
  height: 56px;
  object-fit: contain;
  border: 1px solid var(--border);
  border-radius: 6px;
}
.jev-image span {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
@media (max-width: 640px) {
  .jev-playground .panel {
    padding: 16px;
  }
  .jev-question {
    padding: 14px;
  }
  .jev-question-top {
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .jev-question-top > :first-child {
    grid-column: 1 / -1;
  }
  .jev-option {
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .jev-option > :first-child {
    grid-column: 1 / -1;
  }
  .jev-answer-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .jev-submit {
    align-items: stretch;
  }
  .jev-submit > button {
    width: 100%;
  }
}
</style>
