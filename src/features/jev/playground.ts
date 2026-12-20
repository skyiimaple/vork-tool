export type QuestionType = 'noul' | 'choice' | 'score'
export interface QuestionDraft {
  key: string
  id: string
  type: QuestionType
  instructions: string
  options: { id: string; description: string }[]
  levels: string[]
}
let sequence = 0
export function newQuestion(type: QuestionType, id: string): QuestionDraft {
  return {
    key: String(++sequence),
    id,
    type,
    instructions: '',
    options: [
      { id: 'option_1', description: '' },
      { id: 'option_2', description: '' },
    ],
    levels: ['', ''],
  }
}
export function defaultQuestions(): QuestionDraft[] {
  const urgent = newQuestion('noul', 'urgent')
  urgent.instructions = '这条消息是否表达了紧迫性？'
  const choice = newQuestion('choice', 'choice_1')
  choice.instructions = '应该由哪个团队处理？'
  choice.options = [
    { id: 'billing', description: '付款或订阅问题' },
    { id: 'technical', description: '技术故障或集成问题' },
    { id: 'sales', description: '销售咨询' },
  ]
  const score = newQuestion('score', 'score_1')
  score.instructions = '客户的挫败程度如何？'
  score.levels = ['平静陈述事实', '有些不满', '非常愤怒']
  return [urgent, choice, score]
}
export function serializeQuestions(drafts: QuestionDraft[]): string {
  const ids = new Set<string>()
  return JSON.stringify(
    Object.fromEntries(
      drafts.map((q) => {
        const id = q.id.trim()
        if (!id) throw new Error('请填写问题 ID')
        if (ids.has(id)) throw new Error('问题 ID 不能重复')
        ids.add(id)
        const optionIds = new Set<string>()
        const criteria =
          q.type === 'choice'
            ? Object.fromEntries(
                q.options.map((o) => {
                  const optionId = o.id.trim()
                  if (!optionId) throw new Error('请填写选项 ID')
                  if (optionIds.has(optionId)) throw new Error('选项 ID 不能重复')
                  if (!o.description.trim()) throw new Error('请填写选项说明')
                  optionIds.add(optionId)
                  return [optionId, o.description]
                }),
              )
            : q.levels
        if (q.type === 'score' && q.levels.some((level) => !level.trim()))
          throw new Error('请填写每个评分等级的说明')
        return [
          id,
          {
            type: q.type,
            instructions: q.instructions,
            ...(q.type !== 'noul' ? { criteria } : {}),
          },
        ]
      }),
    ),
    null,
    2,
  )
}
export function parseQuestions(json: string): QuestionDraft[] {
  const parsed: unknown = JSON.parse(json)
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
    throw new Error('问题须为 JSON 对象')
  return Object.entries(parsed).map(([id, value]) => {
    if (id !== id.trim()) throw new Error('问题 ID 含首尾空格，请继续使用 JSON 编辑或先修正 ID')
    const q = value as Record<string, unknown> | null
    if (!q || typeof q !== 'object' || !['noul', 'choice', 'score'].includes(String(q.type)))
      throw new Error('问题类型无效')
    if (
      typeof q.instructions !== 'string' ||
      Object.keys(q).some((k) => !['type', 'instructions', 'criteria'].includes(k))
    )
      throw new Error('此问题包含高级结构，请继续使用 JSON 编辑，避免丢失内容')
    if (q.type === 'noul' && Object.hasOwn(q, 'criteria'))
      throw new Error('Noul 包含高级 criteria 字段，请继续使用 JSON 编辑')
    const draft = newQuestion(q.type as QuestionType, id)
    draft.instructions = q.instructions
    if (q.type === 'choice') {
      if (
        !q.criteria ||
        typeof q.criteria !== 'object' ||
        Array.isArray(q.criteria) ||
        Object.values(q.criteria).some((v) => typeof v !== 'string')
      )
        throw new Error('选项包含高级结构，请继续使用 JSON 编辑')
      if (Object.keys(q.criteria).some((id) => id !== id.trim()))
        throw new Error('选项 ID 含首尾空格，请继续使用 JSON 编辑或先修正 ID')
      draft.options = Object.entries(q.criteria).map(([id, description]) => ({
        id,
        description: String(description),
      }))
    }
    if (q.type === 'score') {
      if (!Array.isArray(q.criteria) || q.criteria.some((v) => typeof v !== 'string'))
        throw new Error('等级包含高级结构，请继续使用 JSON 编辑')
      draft.levels = q.criteria
    }
    return draft
  })
}
