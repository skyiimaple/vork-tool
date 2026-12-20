export interface Field {
  label: string
  value: string
  type?: string
  options?: string[]
}
export interface Action {
  label: string
  run: (values: string[]) => unknown | Promise<unknown>
}
export interface Panel {
  fields: Field[]
  actions: Action[]
  preview?: 'html' | 'svg'
}
const f = (label: string, value = '', options?: string[]): Field => ({ label, value, options })
const secret = (label: string): Field => ({ label, value: '', type: 'password' })
const panel = (fields: Field[], actions: Action[], preview?: Panel['preview']): Panel => ({
  fields,
  actions,
  preview,
})
const action = (label: string, run: Action['run']): Action => ({ label, run })
export async function loadPanel(slug: string): Promise<Panel | undefined> {
  const one = async (module: string, fn: string, label = '执行', value = ''): Promise<Panel> => {
    const lib = await importModule(module)
    return panel([f('输入', value)], [action(label, (v) => lib[fn]!(v[0]!))])
  }
  if (slug === 'json') {
    const m = await import('@/browser/json')
    return panel(
      [f('JSON 输入', '{"name":"Shrimp","ready":true}')],
      [action('格式化', (v) => m.formatJson(v[0]!)), action('压缩', (v) => m.minifyJson(v[0]!))],
    )
  }
  const direct: Record<string, [string, string, string?, string?]> = {
    jwt: ['jwt', 'decodeJwt', '解码'],
    cron: ['cron', 'analyzeCron', '分析', '*/5 * * * *'],
    sql: ['sql', 'formatSql', '格式化', 'select * from users where id = 1'],
    markdown: ['markdown', 'markdownToHtml', '转换', '# Hello Vork'],
    color: ['color', 'convertColor', '转换', '#2563eb'],
    'user-agent': ['user-agent', 'parseUserAgent', '解析', navigator.userAgent],
    chmod: ['parity-basics', 'chmodInfo', '解析', '755'],
    'text-stats': ['parity-basics', 'textStats'],
    numeronym: ['parity-basics', 'numeronym', '转换', 'internationalization'],
    slugify: ['parity-converters', 'slugify'],
    'yaml-format': ['parity-web-data', 'formatYaml'],
    'xml-format': ['parity-xml', 'formatXml'],
    'xml-to-json': ['parity-xml', 'xmlToJson'],
    'json-to-xml': ['parity-xml', 'jsonToXml'],
    'ipv4-subnet': ['parity-network', 'calculateIpv4Subnet', '计算', '192.168.1.0/24'],
    'ipv4-address': ['parity-network', 'convertIpv4Address', '转换', '192.168.1.1'],
    'mime-types': ['parity-web-reference', 'findMimeTypes', '搜索'],
    'http-status': ['parity-web-reference', 'findHttpStatuses', '搜索'],
    'email-normalizer': ['parity-text-misc', 'normalizeEmail'],
    'regex-cheatsheet': ['parity-text-misc', 'searchRegexCheatsheet', '搜索'],
    'outlook-safe-link': ['parity-reference-more', 'decodeOutlookSafeLink'],
    'git-commands': ['parity-reference-more', 'findGitCommands', '搜索'],
    'emoji-picker': ['parity-reference-more', 'findCommonEmojis', '搜索'],
    iban: ['parity-iban', 'inspectIban'],
    'docker-compose': [
      'parity-docker-compose',
      'dockerRunToCompose',
      '转换',
      'docker run -d -p 8080:80 --name web nginx',
    ],

    'password-strength': ['parity-small-gaps', 'analyzePasswordStrength'],
    'ascii-text': ['parity-small-gaps', 'drawAsciiText'],
  }
  if (direct[slug]) {
    const p = await one(...direct[slug])
    if (['markdown', 'html-editor'].includes(slug)) p.preview = 'html'
    return p
  }
  if (slug === 'url') {
    const m = await import('@/browser/encoding')
    return panel(
      [f('URL / 文本')],
      [
        action('编码', (v) => m.encodeUrlComponent(v[0]!)),
        action('解码', (v) => m.decodeUrlComponent(v[0]!)),
        action('解析查询参数', (v) => m.parseQueryParameters(v[0]!)),
      ],
    )
  }
  const pairs: Record<string, [string, string, string, string, string]> = {
    base64: ['base64', 'encodeBase64Utf8', 'decodeBase64Utf8', '编码', '解码'],

    'yaml-json': ['structured-data', 'yamlToJson', 'jsonToYaml', 'YAML → JSON', 'JSON → YAML'],
    'json-toml': ['structured-data', 'jsonToToml', 'tomlToJson', 'JSON → TOML', 'TOML → JSON'],
    'yaml-toml': ['parity-web-data', 'yamlToToml', 'tomlToYaml', 'YAML → TOML', 'TOML → YAML'],
    'html-entities': ['parity-basics', 'encodeHtmlEntities', 'decodeHtmlEntities', '编码', '解码'],
    'binary-text': [
      'parity-converters',
      'textToBinary',
      'binaryToText',
      '文本 → 二进制',
      '二进制 → 文本',
    ],
    'unicode-text': [
      'parity-converters',
      'textToUnicode',
      'unicodeToText',
      '文本 → Unicode',
      'Unicode → 文本',
    ],
    'nato-alphabet': [
      'parity-reference-more',
      'toNatoAlphabet',
      'fromNatoAlphabet',
      '编码',
      '解码',
    ],
  }
  if (pairs[slug]) {
    const [mod, a, b, al, bl] = pairs[slug]
    const lib = await importModule(mod)
    return panel(
      [f('输入')],
      [action(al, (v) => lib[a]!(v[0]!)), action(bl, (v) => lib[b]!(v[0]!))],
    )
  }
  if (slug === 'json-diff') {
    const { diffJson } = await import('@/browser/json-diff')
    return panel(
      [f('原始 JSON', '{}'), f('新 JSON', '{}')],
      [action('比较', (v) => diffJson(v[0]!, v[1]!))],
    )
  }
  if (slug === 'csv-json') {
    const m = await import('@/browser/delimited')
    return panel(
      [f('输入'), f('分隔符', ',', [',', '\t'])],
      [
        action('CSV → JSON', (v) => m.delimitedToJson(v[0]!, v[1] as ',' | '\t')),
        action('JSON → CSV', (v) => m.jsonToDelimited(v[0]!, v[1] as ',' | '\t')),
      ],
    )
  }
  if (slug === 'radix') {
    const m = await import('@/browser/encoding')
    return panel(
      [
        f('数值', '255'),
        f('原进制', '10', ['2', '8', '10', '16']),
        f('目标进制', '16', ['2', '8', '10', '16']),
      ],
      [action('转换', (v) => m.convertRadix(v[0]!, Number(v[1]) as 2, Number(v[2]) as 2))],
    )
  }
  if (slug === 'text-case') {
    const m = await import('@/browser/text-processing')
    return panel(
      [
        f('文本', 'hello world'),
        f('格式', 'camel', ['camel', 'pascal', 'snake', 'kebab', 'title', 'upper', 'lower']),
      ],
      [action('转换', (v) => m.convertTextCase(v[0]!, v[1] as 'camel'))],
    )
  }
  if (slug === 'list') {
    const m = await import('@/browser/text-processing')
    return panel(
      [
        f('每行一项'),
        f('排序', 'none', ['none', 'asc', 'desc']),
        f('去重', 'true', ['true', 'false']),
      ],
      [
        action('处理', (v) =>
          m.processList(v[0]!, { sort: v[1] as 'none', deduplicate: v[2] === 'true' }),
        ),
      ],
    )
  }
  if (slug === 'hash') {
    const m = await import('@/browser/hash')
    return panel(
      [f('文本'), f('算法', 'SHA-256', ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'])],
      [action('计算', (v) => m.hashText(v[0]!, v[1] as 'SHA-256'))],
    )
  }
  if (slug === 'timestamp') {
    const m = await import('@/browser/timestamp')
    return panel(
      [
        f('时间戳或 ISO 日期', String(Date.now())),
        f('单位', 'milliseconds', ['seconds', 'milliseconds']),
      ],
      [
        action('时间戳 → 日期', (v) => m.parseTimestamp(v[0]!, v[1] as 'milliseconds')),
        action('日期 → 时间戳', (v) => m.fromIso(v[0]!)),
      ],
    )
  }
  if (slug === 'uuid') {
    const m = await import('@/browser/uuid')
    return panel(
      [f('数量', '1')],
      [
        action('生成', (v) => {
          const r = m.generateUuidBatch(Number(v[0]))
          return r.ok ? { ok: true, value: r.value.join('\n') } : r
        }),
      ],
    )
  }
  if (slug === 'regex') {
    const m = await import('@/browser/regex')
    return panel(
      [f('表达式', '\\w+'), f('标志', 'g'), f('文本', 'hello world')],
      [action('匹配', (v) => m.runRegex(v[0]!, v[1]!, v[2]!))],
    )
  }
  if (slug === 'password') {
    const m = await import('@/browser/password')
    return panel(
      [
        f('长度', '20'),
        f('小写字母', 'true', ['true', 'false']),
        f('大写字母', 'true', ['true', 'false']),
        f('数字', 'true', ['true', 'false']),
        f('符号', 'true', ['true', 'false']),
        secret('待分析密码'),
      ],
      [
        action('生成', (v) =>
          m.generatePassword({
            length: Number(v[0]),
            lower: v[1] === 'true',
            upper: v[2] === 'true',
            digits: v[3] === 'true',
            symbols: v[4] === 'true',
          }),
        ),
        action('分析强度', (v) => m.analyzePassword(v[5]!)),
      ],
    )
  }
  if (slug === 'text-diff') {
    const m = await import('@/browser/parity-basics')
    return panel([f('原文本'), f('新文本')], [action('比较', (v) => m.diffTextLines(v[0]!, v[1]!))])
  }
  if (slug === 'basic-auth') {
    const m = await import('@/browser/parity-basics')
    return panel(
      [f('用户名'), secret('密码')],
      [action('生成', (v) => m.basicAuthHeader(v[0]!, v[1]!))],
    )
  }
  if (slug === 'hmac') {
    const m = await import('@/browser/parity-basics')
    return panel(
      [f('消息'), secret('密钥'), f('算法', 'SHA-256', ['SHA-256', 'SHA-384', 'SHA-512'])],
      [action('计算', (v) => m.hmacHex(v[1]!, v[0]!, v[2] as 'SHA-256'))],
    )
  }
  if (slug === 'roman-numeral') {
    const m = await import('@/browser/parity-basics')
    return panel(
      [f('数字或罗马数字', '2026')],
      [
        action('数字 → 罗马', (v) => m.integerToRoman(Number(v[0]))),
        action('罗马 → 数字', (v) => m.romanToInteger(v[0]!)),
      ],
    )
  }
  if (slug === 'mac-vendor') {
    const m = await import('@/browser/parity-mac-vendor')
    return panel(
      [f('MAC 地址', '00:1A:2B:00:00:00')],
      [
        action('查询', (v) => m.lookupMacVendor(v[0]!)),
        action('准备离线数据库', async () => {
          await m.prepareMacVendorOffline()
          return '离线数据库已就绪'
        }),
      ],
    )
  }
  const generated: Record<string, [string, string]> = {
    ulid: ['parity-converters', 'generateUlid'],
    'random-port': ['parity-converters', 'randomPort'],
    'mac-address': ['parity-network', 'generateMacAddress'],
    'ipv6-ula': ['parity-network-extra', 'generateIpv6Ula'],
    'rsa-key-pair': ['parity-crypto', 'generateRsaKeyPair'],
  }
  if (generated[slug]) {
    const [mod, fn] = generated[slug]
    const m = await importModule(mod)
    return panel([], [action('生成', () => m[fn]!())])
  }
  if (slug === 'temperature') {
    const m = await import('@/browser/parity-converters')
    return panel(
      [f('温度', '25'), f('原单位', 'C', ['C', 'F', 'K']), f('目标单位', 'F', ['C', 'F', 'K'])],
      [action('转换', (v) => m.convertTemperature(Number(v[0]), v[1] as 'C', v[2] as 'C'))],
    )
  }
  if (slug === 'percentage') {
    const m = await import('@/browser/parity-web-data')
    return panel(
      [f('数值 / 百分比', '20'), f('总量', '100')],
      [
        action('计算百分比对应值', (v) => m.percentOf(Number(v[0]), Number(v[1]))),
        action('计算占比', (v) => m.percentShare(Number(v[0]), Number(v[1]))),
      ],
    )
  }
  if (slug === 'og-meta') {
    const m = await import('@/browser/parity-web-data')
    return panel(
      [f('标题'), f('描述'), f('页面 URL'), f('图片 URL')],
      [
        action('生成', (v) =>
          m.generateOgTags({ title: v[0]!, description: v[1]!, url: v[2]!, image: v[3]! }),
        ),
      ],
    )
  }
  if (slug === 'svg-placeholder') {
    const m = await import('@/browser/parity-web-data')
    return panel(
      [f('宽', '640'), f('高', '360'), f('背景色', '#e2e8f0'), f('文字', '640 × 360')],
      [action('生成', (v) => m.generateSvgPlaceholder(Number(v[0]), Number(v[1]), v[2]!, v[3]!))],
      'svg',
    )
  }
  if (slug === 'text-encryption') {
    const m = await import('@/browser/parity-crypto')
    return panel(
      [f('文本或密文'), secret('密码')],
      [
        action('加密', (v) => m.encryptText(v[0]!, v[1]!)),
        action('解密', (v) => m.decryptText(v[0]!, v[1]!)),
      ],
    )
  }
  if (slug === 'totp') {
    const m = await import('@/browser/parity-crypto')
    return panel(
      [f('Base32 密钥')],
      [
        action('生成密钥', () => m.generateTotpSecret()),
        action('计算验证码', (v) => m.totp(v[0]!)),
      ],
    )
  }
  if (slug === 'lorem-ipsum') {
    const m = await import('@/browser/parity-text-misc')
    return panel([f('段落数量', '3')], [action('生成', (v) => m.generateLoremIpsum(Number(v[0])))])
  }
  if (slug === 'text-mask') {
    const m = await import('@/browser/parity-text-misc')
    return panel(
      [f('文本'), f('保留开头', '3'), f('保留结尾', '4')],
      [action('脱敏', (v) => m.maskText(v[0]!, Number(v[1]), Number(v[2])))],
    )
  }
  if (slug === 'ipv4-range') {
    const m = await import('@/browser/parity-network-extra')
    return panel(
      [f('起始地址', '192.168.1.1'), f('结束地址', '192.168.1.255')],
      [action('展开', (v) => m.expandIpv4Range(v[0]!, v[1]!).join('\n'))],
    )
  }
  if (slug === 'qr-code' || slug === 'wifi-qr-code') {
    const m = await import('@/browser/parity-qr')
    return slug === 'qr-code'
      ? panel(
          [f('内容', 'https://vorkweb.cn')],
          [action('生成二维码', (v) => m.generateQrSvg(v[0]!))],
          'svg',
        )
      : panel(
          [
            f('SSID'),
            secret('密码'),
            f('安全类型', 'WPA', ['WPA', 'WEP', 'nopass']),
            f('隐藏网络', 'false', ['false', 'true']),
          ],
          [
            action('生成二维码', (v) =>
              m.generateQrSvg(
                m.buildWifiPayload({
                  ssid: v[0]!,
                  password: v[1]!,
                  security: v[2] as 'WPA',
                  hidden: v[3] === 'true',
                }),
              ),
            ),
          ],
          'svg',
        )
  }
  if (slug === 'math-expression') {
    const m = await import('@/browser/parity-math')
    return panel(
      [f('表达式', 'sqrt(16) + 2^3')],
      [action('计算', (v) => m.evaluateMathExpression(v[0]!))],
    )
  }
  if (slug === 'eta') {
    const m = await import('@/browser/parity-math')
    return panel(
      [f('距离 (km)', '100'), f('速度 (km/h)', '60')],
      [action('计算耗时 (秒)', (v) => m.calculateEtaSeconds(Number(v[0]), Number(v[1])))],
    )
  }
  if (slug === 'bcrypt') {
    const m = await import('@/browser/parity-crypto-advanced')
    return panel(
      [secret('密码'), f('哈希'), f('cost', '10')],
      [
        action('生成哈希', (v) => m.generateBcryptHash(v[0]!, Number(v[2]))),
        action('验证', (v) => m.verifyBcryptHash(v[0]!, v[1]!)),
      ],
    )
  }
  if (slug === 'bip39-mnemonic') {
    const m = await import('@/browser/parity-crypto-advanced')
    return panel(
      [f('助记词'), secret('口令'), f('词数', '12', ['12', '24'])],
      [
        action('生成', (v) => m.generateMnemonicPhrase(Number(v[2]) as 12)),
        action('校验', (v) => m.validateMnemonicPhrase(v[0]!)),
        action('派生种子', (v) => m.deriveMnemonicSeed(v[0]!, v[1]!)),
      ],
    )
  }
  if (slug === 'phone-number') {
    const m = await import('@/browser/parity-phone')
    return panel(
      [f('电话号码'), f('国家/地区', 'CN')],
      [action('解析', (v) => m.inspectPhoneNumber(v[0]!, v[1]!))],
    )
  }
  if (slug === 'token-generator') {
    const m = await import('@/browser/parity-small-gaps')
    return panel(
      [
        f('长度', '32'),
        f('字符集', 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'),
      ],
      [action('生成', (v) => m.generateToken(Number(v[0]), v[1]!))],
    )
  }
  if (slug === 'device-info')
    return panel(
      [],
      [
        action('读取', () => ({
          userAgent: navigator.userAgent,
          language: navigator.language,
          platform: navigator.platform,
          screen: { width: screen.width, height: screen.height },
          viewport: { width: innerWidth, height: innerHeight },
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        })),
      ],
    )
  if (slug === 'benchmark')
    return panel(
      [f('基准场景', 'sort', ['sort', 'json'])],
      [
        action('运行基准测试', (v) => {
          const start = performance.now()
          if (v[0] === 'sort')
            Array.from({ length: 1000 }, (_, i) => 1000 - i).sort((a, b) => a - b)
          else
            JSON.stringify(
              Array.from({ length: 1000 }, (_, index) => ({ index, label: `item-${index}` })),
            )
          return `${v[0] === 'sort' ? '1000 个数字排序' : '1000 个对象 JSON 序列化'}：${(performance.now() - start).toFixed(3)} 毫秒`
        }),
      ],
    )
  return undefined
}
// Explicit dynamic import table allows Vite to split and resolve workspace package modules.
const modules = import.meta.glob(['./browser/*.ts', '!./browser/*.d.ts', '!./browser/*.test.ts'])
async function importModule(
  name: string,
): Promise<Record<string, (...args: unknown[]) => unknown>> {
  const load = modules[`./browser/${name}.ts`]
  if (!load) throw new Error(`未找到模块 ${name}`)
  return (await load()) as Record<string, (...args: unknown[]) => unknown>
}
