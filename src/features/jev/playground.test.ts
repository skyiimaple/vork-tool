import { expect, it } from 'vitest'
import { defaultQuestions, parseQuestions, serializeQuestions } from './playground'

it('round trips all three question types through the visual editor', () => {
  const questions = defaultQuestions()
  const json = serializeQuestions(questions)
  expect(JSON.parse(json)).toMatchObject({
    urgent: { type: 'noul' },
    choice_1: { type: 'choice', criteria: { technical: '技术故障或集成问题' } },
    score_1: { type: 'score', criteria: ['平静陈述事实', '有些不满', '非常愤怒'] },
  })
  expect(JSON.parse(serializeQuestions(parseQuestions(json)))).toEqual(JSON.parse(json))
})
it('rejects duplicate question and choice IDs instead of silently dropping entries', () => {
  const questions = defaultQuestions()
  questions[1]!.id = questions[0]!.id
  expect(() => serializeQuestions(questions)).toThrow('问题 ID 不能重复')
  const choices = defaultQuestions()
  choices[1]!.options[1]!.id = choices[1]!.options[0]!.id
  expect(() => serializeQuestions(choices)).toThrow('选项 ID 不能重复')
})
it('keeps advanced structured instructions from being lost on visual conversion', () => {
  expect(() => parseQuestions('{"q":{"type":"noul","instructions":{"text":"hi"}}}')).toThrow(
    '继续使用 JSON',
  )
})
it('refuses lossy conversion of advanced fields and whitespace-sensitive IDs', () => {
  for (const json of [
    '{"q":{"type":"noul","instructions":"hi","criteria":{"yes":"yes"}}}',
    '{" q ":{"type":"noul","instructions":"hi"}}',
    '{"q":{"type":"choice","instructions":"hi","criteria":{" a ":"A","b":"B"}}}',
  ])
    expect(() => parseQuestions(json)).toThrow('继续使用 JSON')
})
