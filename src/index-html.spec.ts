import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const indexHtml = readFileSync(resolve(here, '../index.html'), 'utf8')
const brandMark = readFileSync(resolve(here, '../public/maple-toolbox-mark.svg'), 'utf8')

it("uses the maple toolbox mark and Maple's 工具箱 title", () => {
  expect(indexHtml).toContain(
    '<link rel="icon" type="image/svg+xml" href="%BASE_URL%maple-toolbox-mark.svg" />',
  )
  expect(indexHtml).toContain("<title>Maple's 工具箱</title>")
  expect(brandMark).toContain('<svg')
  expect(brandMark).toContain("Maple's 工具箱")
})
