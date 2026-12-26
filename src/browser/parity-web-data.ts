import { formatYaml as format, yamlToToml as fromYaml } from '@vorkkit/core/yaml'
import { tomlToYaml as fromToml } from '@vorkkit/core/toml'
import { generateOgTags, generateSvgPlaceholder } from '@vorkkit/core/reference'
import { percentOf, percentShare } from '@vorkkit/core/math'
import { fromCoreResult, type Result } from './result'

export { generateOgTags, generateSvgPlaceholder, percentOf, percentShare }

export function yamlToToml(input: string): Result<string> {
  return fromCoreResult(fromYaml(input))
}

export function tomlToYaml(input: string): Result<string> {
  return fromCoreResult(fromToml(input))
}

export function formatYaml(input: string): Result<string> {
  return fromCoreResult(format(input))
}
