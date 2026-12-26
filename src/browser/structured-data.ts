import { jsonToYaml as toYaml, yamlToJson as fromYaml } from '@vorkkit/core/yaml'
import { jsonToToml as toToml, tomlToJson as fromToml } from '@vorkkit/core/toml'
import { fromCoreResult, type Result } from './result'

export function yamlToJson(input: string): Result<string> {
  return fromCoreResult(fromYaml(input))
}

export function jsonToYaml(input: string): Result<string> {
  return fromCoreResult(toYaml(input))
}

export function tomlToJson(input: string): Result<string> {
  return fromCoreResult(fromToml(input))
}

export function jsonToToml(input: string): Result<string> {
  return fromCoreResult(toToml(input))
}
