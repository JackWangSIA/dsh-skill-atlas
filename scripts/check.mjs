import { readFile, stat } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ZH, EN } from '../src/i18n.js'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const failures = []
const check = (condition, message) => {
  if (!condition) failures.push(message)
}

const pkg = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'))
check(pkg.name === 'dsh-skill-atlas', 'package name')
check(pkg.type === 'module', 'package type')
check(pkg.dsh?.bundle?.patch === './cordis.patch.yml', 'bundle patch')
check(pkg.dsh?.client?.platform === 'web', 'client platform')
check(pkg.exports?.['.'] === './lib/index.js', 'host export')
check(pkg.exports?.['./client'] === './lib/client.js', 'client export')
check(pkg.exports?.['./icon'] === './icon.svg', 'icon export')
check(pkg.exports?.['./locale/*.json'] === './locale/*.json', 'locale export')
for (const file of ['lib/index.js', 'lib/client.js', 'lib/host/core.js', 'lib/host/installer.js', 'lib/host/service.js', 'cordis.patch.yml', 'icon.svg', 'README.md', 'LICENSE', 'locale/zh.json', 'locale/en.json']) {
  try {
    await stat(resolve(root, file))
  } catch {
    failures.push('missing file: ' + file)
  }
}
const icon = await readFile(resolve(root, 'icon.svg'), 'utf8')
check(icon.length < 256 * 1024, 'icon size')
check(icon.startsWith('<svg') && icon.includes('viewBox="0 0 36 36"'), 'icon shape')
check(!/<script|<style|<text|<foreignObject/i.test(icon), 'icon must be self-contained geometry')
const zh = JSON.parse(await readFile(resolve(root, 'locale/zh.json'), 'utf8'))
const en = JSON.parse(await readFile(resolve(root, 'locale/en.json'), 'utf8'))
check(zh.meta?.title && zh.meta?.description, 'zh metadata')
check(en.meta?.title && en.meta?.description, 'en metadata')
check(/技能图谱/.test(zh.meta.title) && /Skill Atlas/.test(en.meta.title), 'metadata titles')
check(!zh.meta.detail && !en.meta.detail, 'no detail document declared')

for (const [label, dict] of [['zh', ZH], ['en', EN]]) {
  check(Object.keys(dict).length > 200, label + ' dictionary size')
}
check(
  JSON.stringify(Object.keys(ZH).sort()) === JSON.stringify(Object.keys(EN).sort()),
  'zh/en key parity',
)

const appSource = await readFile(resolve(root, 'src/app.jsx'), 'utf8')
const clientSource = await readFile(resolve(root, 'src/client.jsx'), 'utf8')
const used = new Set()
for (const source of [appSource, clientSource]) {
  for (const match of source.matchAll(/\bt\(\s*['"]([^'"]+)['"]/g)) used.add(match[1])
}
// Dynamic key families are built by concatenation; their concrete members are
// checked through the root/status dictionaries at runtime.
const dynamicPrefixes = ['root.', 'git.status.', 'git.short.', 'git.detail.', 'graph.nodeLabel.']
const missingKeys = [...used].filter(key => !dynamicPrefixes.includes(key) && !(key in ZH))
check(missingKeys.length === 0, 'missing UI copy keys: ' + missingKeys.join(', '))

const built = await readFile(resolve(root, 'lib/client.js'), 'utf8')
check(built.includes("id:'dsh-skill-atlas'"), 'built client loader id')
check(built.includes('function apply(ctx)'), 'built client apply')
check(!built.includes("from '@deepseek-ai/dsh-client-ui-primitives'"), 'no direct UI primitive import')

if (failures.length) {
  console.error('Skill Atlas checks failed:\n - ' + failures.join('\n - '))
  process.exit(1)
}
console.log('Skill Atlas checks passed: manifest, files, icon, metadata, ' + Object.keys(ZH).length + ' localized keys, client artifact.')
