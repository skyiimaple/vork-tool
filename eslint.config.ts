import { globalIgnores } from 'eslint/config'
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import vue from 'eslint-plugin-vue'
import skip from '@vue/eslint-config-prettier/skip-formatting'
export default defineConfigWithVueTs(
  globalIgnores(['dist/**']),
  vue.configs['flat/essential'],
  vueTsConfigs.recommended,
  {
    languageOptions: {
      parserOptions: {
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  { rules: { 'vue/multi-word-component-names': 'off' } },
  skip,
)
