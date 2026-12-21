/**
 * Skill Atlas — pure document, proposal and formatting helpers.
 *
 * Nothing in this module touches the filesystem or Cordis. The service layer
 * feeds it UTF-8 text and offsets, which keeps every local edit auditable and
 * makes the parser straightforward to unit-test.
 */
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml'

export const SKILL_NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export const MAX_SKILL_BYTES = 2 * 1024 * 1024
export const PROPOSAL_TARGETS = new Set([
  'description',
  'whenToUse',
  'version',
  'section',
  'newSection',
  'document',
])

export function isSkillName(value) {
  return typeof value === 'string' && SKILL_NAME_RE.test(value)
}

export function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function sha256(text) {
  return globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
    .then(bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join(''))
}

export function detectEol(raw) {
  return String(raw).includes('\r\n') ? '\r\n' : '\n'
}

/**
 * Split a UTF-8 skill file into its YAML frontmatter and body, preserving the
 * exact character offsets needed to write an edit back without reformatting
 * unrelated text. Only a delimiter at column 0 closes the frontmatter (the
 * same rule DSH's filesystem provider applies).
 */
export function splitFrontmatter(raw) {
  const text = String(raw ?? '')
  const bom = text.charCodeAt(0) === 0xfeff
  const start = bom ? 1 : 0
  const eol = detectEol(text)
  const result = {
    hasFrontmatter: false,
    ok: false,
    error: null,
    data: {},
    body: text.slice(start),
    bodyStart: start,
    fmStart: start,
    fmEnd: start,
    bom,
    eol,
  }
  const firstNl = text.indexOf('\n', start)
  if (firstNl < 0) return result
  const firstLine = text.slice(start, firstNl).replace(/\r$/, '')
  if (firstLine !== '---') return result

  let scan = firstNl + 1
  let closeStart = -1
  let bodyStart = -1
  while (scan <= text.length) {
    const nl = text.indexOf('\n', scan)
    const lineEnd = nl < 0 ? text.length : nl
    const line = text.slice(scan, lineEnd).replace(/\r$/, '')
    if (line === '---') {
      closeStart = scan
      bodyStart = nl < 0 ? text.length : nl + 1
      break
    }
    if (nl < 0) break
    scan = nl + 1
  }
  if (closeStart < 0) {
    return {
      ...result,
      hasFrontmatter: true,
      error: 'FRONTMATTER_UNCLOSED',
      body: '',
      bodyStart: text.length,
      fmEnd: text.length,
    }
  }
  result.hasFrontmatter = true
  result.fmEnd = bodyStart
  result.bodyStart = bodyStart
  result.body = text.slice(bodyStart)
  const yamlText = text.slice(firstNl + 1, closeStart)
  try {
    const parsed = parseYaml(yamlText)
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      result.error = 'FRONTMATTER_NOT_OBJECT'
      return result
    }
    result.data = parsed
    result.ok = true
  } catch (error) {
    result.error = 'FRONTMATTER_YAML: ' + String(error?.message || error).split(/\r?\n/)[0].slice(0, 240)
  }
  return result
}

function cleanMetaValue(value) {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return ''
}

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object || {}, key)
}

/**
 * Mirror the parts of DSH's fs-provider validation that decide whether a file
 * is accepted into the skill catalog. Codex uses the same Agent Skills
 * frontmatter, without DSH's invocation switches.
 */
export function validateFrontmatter(parsed, fallbackName = '') {
  const errors = []
  const data = parsed.data || {}
  if (!parsed.hasFrontmatter) errors.push('MISSING_FRONTMATTER')
  else if (!parsed.ok) errors.push(parsed.error || 'INVALID_FRONTMATTER')
  const rawName = data.name
  const rawDescription = data.description
  const name = typeof rawName === 'string' && rawName.length > 0 ? rawName : ''
  const description = typeof rawDescription === 'string' && rawDescription.length > 0 ? rawDescription : ''
  if (parsed.ok) {
    if (!name) errors.push('MISSING_NAME')
    else if (!isSkillName(name)) errors.push('INVALID_NAME')
    if (!description) errors.push('MISSING_DESCRIPTION')
  }
  const invocation = { modelInvocable: true, userInvocable: true }
  if (parsed.ok) {
    for (const legacy of ['disableModelInvocation', 'modelInvocable', 'userInvocable']) {
      if (hasOwn(data, legacy)) errors.push('LEGACY_INVOCATION_KEY')
    }
    for (const key of ['disable-model-invocation', 'user-invocable']) {
      if (!hasOwn(data, key)) continue
      if (typeof data[key] !== 'boolean') errors.push('INVALID_INVOCATION_BOOLEAN')
    }
    if (data['disable-model-invocation'] === true) invocation.modelInvocable = false
    if (data['user-invocable'] === false) invocation.userInvocable = false
  }
  return {
    errors,
    validDsh: errors.length === 0,
    validCodex: parsed.ok && Boolean(name) && Boolean(description),
    invocation,
    name: name || fallbackName,
    declaredName: name,
    description,
  }
}

export function parseDocumentMeta(raw, { fallbackName = '' } = {}) {
  const parsed = splitFrontmatter(raw)
  const validation = validateFrontmatter(parsed, fallbackName)
  const data = parsed.data || {}
  const metaVersion = data.metadata && typeof data.metadata === 'object' && !Array.isArray(data.metadata)
    ? data.metadata.version
    : undefined
  return {
    ...parsed,
    name: validation.name,
    declaredName: validation.declaredName,
    description: validation.description,
    whenToUse: cleanMetaValue(data.whenToUse ?? data.when_to_use),
    version: cleanMetaValue(data.version ?? metaVersion),
    versionSource: cleanMetaValue(data.version)
      ? 'frontmatter'
      : (cleanMetaValue(metaVersion) ? 'metadata' : ''),
    invocation: validation.invocation,
    validDsh: validation.validDsh,
    validCodex: validation.validCodex,
    errors: validation.errors,
  }
}

function lineRecords(raw, from) {
  const records = []
  let pos = from
  while (pos < raw.length) {
    const nl = raw.indexOf('\n', pos)
    const lineEnd = nl < 0 ? raw.length : nl + 1
    const rawLine = raw.slice(pos, nl < 0 ? raw.length : nl).replace(/\r$/, '')
    records.push({ start: pos, end: lineEnd, text: rawLine })
    if (nl < 0) break
    pos = nl + 1
  }
  return records
}

/**
 * Parse Markdown ATX headings outside fenced code blocks and build a heading
 * tree. Each section owns only the text between its heading and the next
 * heading of ANY level. That lets a node edit replace its own introduction
 * without touching child sections, the frontmatter or any unrelated bytes.
 */
export function parseSections(raw, bodyStart) {
  const lines = lineRecords(raw, bodyStart)
  const headings = []
  let fence = null
  for (const line of lines) {
    const fenceMatch = line.text.match(/^[ \t]{0,3}(`{3,}|~{3,})(.*)$/)
    if (fence) {
      if (
        fenceMatch
        && fenceMatch[1][0] === fence.char
        && fenceMatch[1].length >= fence.len
        && fenceMatch[2].trim() === ''
      ) {
        fence = null
      }
      continue
    }
    if (fenceMatch) {
      fence = { char: fenceMatch[1][0], len: fenceMatch[1].length }
      continue
    }
    const heading = line.text.match(/^(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/)
    if (!heading) continue
    const title = heading[2].trim()
    if (!title) continue
    headings.push({
      level: heading[1].length,
      title,
      headingStart: line.start,
      headingTextEnd: line.start + line.text.length,
      headingLineEnd: line.end,
    })
  }

  const roots = []
  const flat = []
  const stack = []
  for (let index = 0; index < headings.length; index += 1) {
    const heading = headings[index]
    while (stack.length && stack[stack.length - 1].level >= heading.level) stack.pop()
    const parent = stack[stack.length - 1] || null
    const node = {
      id: 's' + index,
      index,
      level: heading.level,
      title: heading.title,
      headingStart: heading.headingStart,
      headingTextEnd: heading.headingTextEnd,
      headingLineEnd: heading.headingLineEnd,
      ownStart: heading.headingLineEnd,
      ownEnd: raw.length,
      ownText: '',
      children: [],
      parentId: parent ? parent.id : null,
    }
    if (parent) parent.children.push(node)
    else roots.push(node)
    flat.push(node)
    stack.push(node)
  }
  for (let index = 0; index < flat.length; index += 1) {
    const node = flat[index]
    node.ownEnd = index + 1 < flat.length ? flat[index + 1].headingStart : raw.length
    node.ownText = raw.slice(node.ownStart, node.ownEnd)
  }

  if (flat.length === 0) {
    const body = raw.slice(bodyStart)
    if (body.trim() !== '') {
      const pseudo = {
        id: 'body',
        index: 0,
        level: 2,
        title: '',
        pseudo: true,
        headingStart: null,
        headingTextEnd: null,
        headingLineEnd: bodyStart,
        ownStart: bodyStart,
        ownEnd: raw.length,
        ownText: body,
        children: [],
        parentId: null,
      }
      roots.push(pseudo)
      flat.push(pseudo)
    }
  }
  return { roots, flat }
}

export function toClientTree(nodes) {
  return (nodes || []).map(node => ({
    id: node.id,
    level: node.level,
    title: node.pseudo ? '' : node.title,
    text: node.ownText.trim(),
    pseudo: node.pseudo === true,
    children: toClientTree(node.children),
  }))
}

export function findAllSections(flat, id) {
  return (flat || []).find(node => node.id === id) || null
}

export function countContentChars(raw, bodyStart) {
  return raw.slice(bodyStart).replace(/\s+/g, '').length
}

export function analyzeSkill(raw, options = {}) {
  const meta = parseDocumentMeta(raw, options)
  const sections = parseSections(raw, meta.bodyStart)
  return {
    hasFrontmatter: meta.hasFrontmatter,
    fmOk: meta.ok,
    fmError: meta.error,
    meta: {
      name: meta.name,
      declaredName: meta.declaredName,
      description: meta.description,
      whenToUse: meta.whenToUse,
      version: meta.version,
      versionSource: meta.versionSource,
      validDsh: meta.validDsh,
      validCodex: meta.validCodex,
      errors: meta.errors,
      invocation: meta.invocation,
    },
    tree: toClientTree(sections.roots),
    sectionCount: sections.flat.filter(node => !node.pseudo).length,
    charCount: countContentChars(raw, meta.bodyStart),
    lineCount: raw.split(/\r?\n/).length,
    bytes: new TextEncoder().encode(raw).byteLength,
    eol: meta.eol,
    raw: raw,
  }
}

function normalizeForEol(text, eol) {
  return String(text ?? '').replace(/\r\n?/g, '\n').replace(/\n/g, eol)
}

export function normalizeEditedText(text, eol) {
  let value = normalizeForEol(text, eol)
  value = value.replace(/^(?:[ \t]*\r?\n)+/, '')
  value = value.replace(/(?:\r?\n[ \t]*)+$/, '')
  return value
}

export function buildFrontmatter(data, eol = '\n') {
  const yamlText = stringifyYaml(data, { lineWidth: 0 }).replace(/\r?\n/g, eol)
  return '---' + eol + yamlText + (yamlText.endsWith(eol) ? '' : eol) + '---' + eol
}

class EditError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}
export { EditError }

/**
 * Apply only the requested metadata fields. Other frontmatter keys and the
 * complete Markdown body are preserved semantically / byte-for-byte.
 */
export function applyMetaEdits(raw, updates = {}) {
  const parsed = splitFrontmatter(raw)
  if (!parsed.hasFrontmatter) throw new EditError('missing-frontmatter', '这个文件没有 YAML frontmatter，无法按字段编辑。')
  if (!parsed.ok) throw new EditError('bad-frontmatter', 'frontmatter 不是有效的 YAML 对象：' + (parsed.error || ''))
  const data = { ...parsed.data }
  if (updates.description !== undefined) {
    const value = String(updates.description).trim()
    if (!value) throw new EditError('description-required', '描述不能为空：DSH 和 Codex 都依赖它判断何时使用这个 Skill。')
    data.description = value
  }
  if (updates.whenToUse !== undefined) {
    const value = String(updates.whenToUse).trim()
    const key = hasOwn(parsed.data, 'whenToUse') || !hasOwn(parsed.data, 'when_to_use')
      ? 'whenToUse'
      : 'when_to_use'
    if (value) data[key] = value
    else {
      delete data.whenToUse
      delete data.when_to_use
    }
  }
  if (updates.version !== undefined) {
    const value = String(updates.version).trim()
    if (value) {
      if (value.length > 80) throw new EditError('version-too-long', '版本号过长（最多 80 个字符）。')
      data.version = value
    } else {
      delete data.version
      if (data.metadata && typeof data.metadata === 'object' && !Array.isArray(data.metadata) && hasOwn(data.metadata, 'version')) {
        const metadata = { ...data.metadata }
        delete metadata.version
        if (Object.keys(metadata).length === 0) delete data.metadata
        else data.metadata = metadata
      }
    }
  }
  const front = buildFrontmatter(data, parsed.eol)
  return (parsed.bom ? '\uFEFF' : '') + front + raw.slice(parsed.bodyStart)
}

/**
 * Replace one heading (optional) and its own introduction text. Child sections
 * and sibling sections remain byte-for-byte untouched.
 */
export function applySectionEdit(raw, sectionId, { title, text } = {}) {
  const parsed = splitFrontmatter(raw)
  const sections = parseSections(raw, parsed.bodyStart)
  const section = findAllSections(sections.flat, sectionId)
  if (!section) throw new EditError('section-missing', '找不到这个节点：文件可能已经在外部被修改，请刷新后重试。')
  if (section.pseudo) {
    const value = normalizeEditedText(text, parsed.eol)
    return raw.slice(0, parsed.bodyStart) + (value ? parsed.eol + value + parsed.eol : '')
  }
  const nextTitle = String(title === undefined ? section.title : title).trim().replace(/\r?\n/g, ' ')
  if (!nextTitle) throw new EditError('title-required', '节点标题不能为空。')
  if (nextTitle.length > 300) throw new EditError('title-too-long', '节点标题过长（最多 300 个字符）。')
  const value = normalizeEditedText(text, parsed.eol)
  const rest = raw.slice(section.ownEnd)
  let content = raw.slice(section.headingTextEnd, section.ownStart)
  if (value !== '') content += parsed.eol + value + (rest.length === 0 ? parsed.eol : parsed.eol + parsed.eol)
  else if (rest.length !== 0 && section.ownText.trim() !== '') content += parsed.eol
  const heading = '#'.repeat(section.level) + ' ' + nextTitle
  return raw.slice(0, section.headingStart)
    + heading
    + content
    + rest
}

export function validateSkillDocument(content) {
  const parsed = splitFrontmatter(content)
  const validation = validateFrontmatter(parsed, '')
  return {
    ok: validation.validDsh,
    validation,
    parsed,
    error: validation.errors[0] || '',
  }
}

export function applyDocumentEdit(raw, content, { originalName } = {}) {
  const text = String(content ?? '')
  const parsed = splitFrontmatter(text)
  const validation = validateFrontmatter(parsed, originalName || '')
  if (!parsed.hasFrontmatter) throw new EditError('missing-frontmatter', '完整文档必须保留 YAML frontmatter。')
  if (!parsed.ok) throw new EditError('bad-frontmatter', 'frontmatter 不是有效的 YAML 对象。')
  if (validation.errors.includes('MISSING_NAME') || validation.errors.includes('INVALID_NAME')) {
    throw new EditError('bad-name', 'name 必须是非空的 kebab-case（小写字母、数字和连字符）。')
  }
  if (validation.errors.includes('MISSING_DESCRIPTION')) throw new EditError('description-required', 'description 不能为空。')
  if (validation.errors.includes('LEGACY_INVOCATION_KEY')) {
    throw new EditError('legacy-invocation', '请使用 disable-model-invocation / user-invocable，不要使用旧字段名。')
  }
  if (validation.errors.includes('INVALID_INVOCATION_BOOLEAN')) {
    throw new EditError('bad-invocation', 'disable-model-invocation 与 user-invocable 必须是布尔值。')
  }
  if (originalName && validation.declaredName !== originalName) {
    throw new EditError('name-immutable', '完整文档保存不能修改 name；请新建一个 Skill。')
  }
  return text
}

export function humanizeSkillName(name) {
  const value = String(name || '').trim()
  if (!value) return 'New Skill'
  return value.split('-').map(part => part ? part[0].toUpperCase() + part.slice(1) : part).join(' ')
}

export function createSkillDocument({ name, description, whenToUse = '', version = '', body = '' }) {
  if (!isSkillName(name)) throw new EditError('bad-name', 'name 必须是小写字母、数字和连字符组成的 kebab-case。')
  if (name.length > 64) throw new EditError('name-too-long', 'name 最多 64 个字符。')
  const desc = String(description || '').trim()
  if (!desc) throw new EditError('description-required', '请填写 description，告诉 DSH 与 Codex 这个 Skill 做什么、何时使用。')
  const data = { name, description: desc }
  if (String(whenToUse || '').trim()) data.whenToUse = String(whenToUse).trim()
  if (String(version || '').trim()) data.version = String(version).trim()
  const front = buildFrontmatter(data, '\n')
  const extra = normalizeEditedText(body, '\n')
  if (!extra) return front + '\n# ' + humanizeSkillName(name) + '\n'
  const hasTitle = /^#\s+\S/.test(extra)
  const text = hasTitle ? extra : '# ' + humanizeSkillName(name) + '\n\n' + extra
  return front + '\n' + text + '\n'
}

/**
 * Pull at most one structured edit proposal out of an assistant reply. The
 * proposal is never trusted as applied state; the caller still resolves its
 * target against the current file and the user must press Apply.
 */
export function extractProposal(reply, focus = null) {
  const original = String(reply ?? '')
  let proposal = null
  let warning = null
  const blocks = []
  const re = /```([A-Za-z0-9_-]+)?[ \t]*\r?\n([\s\S]*?)```/g
  let match
  while ((match = re.exec(original))) {
    const lang = (match[1] || '').toLowerCase()
    if (lang !== 'skill-patch' && lang !== 'json') continue
    blocks.push({ start: match.index, end: re.lastIndex, lang, value: match[2].trim() })
  }

  const candidateBlocks = blocks.filter(block => {
    if (block.lang === 'skill-patch') return true
    if (block.lang === 'json') return /"target"\s*:/.test(block.value) && /"content"\s*:/.test(block.value)
    return false
  })
  let invalidSkillPatch = null
  for (const block of candidateBlocks) {
    if (proposal) break
    try {
      const parsed = JSON.parse(block.value)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) continue
      const target = String(parsed.target || '')
      if (!PROPOSAL_TARGETS.has(target)) {
        if (block.lang === 'skill-patch') invalidSkillPatch = block
        continue
      }
      let content = parsed.content
      if (target === 'version') content = String(content ?? '').trim()
      else if (typeof content !== 'string') continue
      const sectionId = typeof parsed.sectionId === 'string' && parsed.sectionId.trim()
        ? parsed.sectionId.trim().slice(0, 40)
        : (target === 'section' && focus && focus.target === 'section' ? focus.sectionId : '')
      if (target === 'section' && !sectionId) {
        if (block.lang === 'skill-patch') invalidSkillPatch = block
        continue
      }
      if (target !== 'version' && String(content).trim() === '') {
        if (block.lang === 'skill-patch') invalidSkillPatch = block
        continue
      }
      const title = typeof parsed.title === 'string' ? parsed.title.trim().slice(0, 300) : ''
      if (target === 'newSection' && !title) {
        if (block.lang === 'skill-patch') invalidSkillPatch = block
        continue
      }
      proposal = {
        summary: String(parsed.summary || '').trim().slice(0, 500) || 'AI 提议的修改',
        target,
        ...(sectionId ? { sectionId } : {}),
        ...(title ? { title } : {}),
        content: target === 'version' ? String(content ?? '').trim() : String(content),
      }
    } catch {
      if (block.lang === 'skill-patch') invalidSkillPatch = block
    }
  }

  let text = original
  // Remove every skill-patch fence; for JSON fences remove only one that yielded a proposal.
  for (const block of [...candidateBlocks].reverse()) {
    const rawBlock = original.slice(block.start, block.end)
    if (block.lang === 'skill-patch') {
      text = text.slice(0, block.start) + text.slice(block.end)
    } else if (proposal) {
      // JSON walkthroughs may be legitimate answer content; remove only the exact
      // block whose parsed target became the proposal.
      try {
        const obj = JSON.parse(block.value)
        if (obj && obj.target === proposal.target && String(obj.content ?? '') === proposal.content) {
          text = text.slice(0, block.start) + text.slice(block.end)
        }
      } catch {}
    }
  }
  if (!proposal && invalidSkillPatch) warning = 'AI 返回的修改提案缺少目标或正文，未生成可应用的修改。'
  text = text.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  if (!text && proposal) text = '我已经起草了一处修改，预览后点击「应用此修改」即可保存。'
  return { text, proposal, warning }
}

export function resolveProposal(proposal, focus = null) {
  if (!proposal) return null
  const next = { ...proposal }
  if (next.target === 'section' && !next.sectionId && focus?.target === 'section') next.sectionId = focus.sectionId
  return next
}

export function updateDataFromProposal(updates, proposal) {
  if (!proposal) return updates
  if (proposal.target === 'description' || proposal.target === 'whenToUse' || proposal.target === 'version') {
    updates[proposal.target] = proposal.content
  }
  return updates
}

export function sanitizeGitRemote(remote) {
  let value = String(remote || '').trim()
  if (!value) return null
  // Never echo credentials embedded in an HTTPS remote back into the UI.
  let host = ''
  let pathname = ''
  const scp = value.match(/^(?:[^@/\s]+@)?([^:/\s]+):(.+)$/)
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(value) && scp) {
    host = scp[1]
    pathname = scp[2]
  } else {
    try {
      const url = new URL(value)
      host = url.hostname
      pathname = url.pathname
    } catch {
      return { host: '', slug: '', url: null }
    }
  }
  pathname = pathname.replace(/^\/+|\/+$/g, '').replace(/\.git$/i, '')
  const isGithub = /(^|\.)github\.com$/i.test(host)
  const slug = isGithub ? pathname : ''
  return {
    host: host.toLowerCase(),
    slug,
    url: slug ? 'https://github.com/' + slug : null,
  }
}

export function versionLabel(version) {
  return version ? 'v' + String(version).replace(/^v/i, '') : ''
}
