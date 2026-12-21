import test from 'node:test'
import assert from 'node:assert/strict'
import {
  analyzeSkill,
  applyDocumentEdit,
  applyMetaEdits,
  applySectionEdit,
  createSkillDocument,
  extractProposal,
  parseDocumentMeta,
  parseSections,
  sanitizeGitRemote,
  splitFrontmatter,
  validateFrontmatter,
  versionLabel,
} from '../lib/host/core.js'

const SAMPLE = [
  '---',
  'name: demo-skill',
  'description: "Do a demo task. Use when testing."',
  'whenToUse: When a demo is needed.',
  'version: 1.2.0',
  'license: MIT',
  '---',
  '',
  '# Demo Skill',
  '',
  'Overview sentence.',
  '',
  '## Workflow',
  '',
  '1. Run the thing.',
  '2. Verify the thing.',
  '',
  '### Details',
  '',
  'Extra detail.',
  '',
  '## Notes',
  '',
  '- Be careful.',
  '',
].join('\n')

test('splitFrontmatter preserves offsets, CRLF and BOM', () => {
  const parsed = splitFrontmatter(SAMPLE)
  assert.equal(parsed.ok, true)
  assert.equal(SAMPLE.slice(parsed.bodyStart).startsWith('\n# Demo Skill'), true)
  assert.equal(parsed.data.name, 'demo-skill')
  assert.equal(parsed.eol, '\n')

  const crlf = '\uFEFF' + SAMPLE.replace(/\n/g, '\r\n')
  const parsedCrlf = splitFrontmatter(crlf)
  assert.equal(parsedCrlf.ok, true)
  assert.equal(parsedCrlf.bom, true)
  assert.equal(parsedCrlf.eol, '\r\n')
  assert.equal(crlf.slice(parsedCrlf.bodyStart).startsWith('\r\n# Demo Skill'), true)
  assert.equal(crlf.slice(parsedCrlf.fmStart, parsedCrlf.fmEnd), SAMPLE.slice(0, splitFrontmatter(SAMPLE).fmEnd).replace(/\n/g, '\r\n'))
})

test('invalid or missing frontmatter is reported without throwing', () => {
  assert.equal(splitFrontmatter('hello').hasFrontmatter, false)
  assert.equal(splitFrontmatter('---\nname: a\n').ok, false)
  assert.equal(splitFrontmatter('---\nname: [a\n---\nbody').ok, false)
  assert.equal(splitFrontmatter('---\n- a\n---\n').error, 'FRONTMATTER_NOT_OBJECT')
})

test('parseSections builds a hierarchy and each node owns only its introduction', () => {
  const parsed = splitFrontmatter(SAMPLE)
  const sections = parseSections(SAMPLE, parsed.bodyStart)
  assert.deepEqual(sections.roots.map(node => node.id), ['s0'])
  assert.deepEqual(sections.roots[0].children.map(node => node.id), ['s1', 's3'])
  assert.deepEqual(sections.roots[0].children[0].children.map(node => node.id), ['s2'])
  const h1 = sections.roots[0]
  const workflow = sections.roots[0].children[0]
  const details = workflow.children[0]
  const notes = sections.roots[0].children[1]
  assert.equal(h1.ownText.trim(), 'Overview sentence.')
  assert.equal(workflow.ownText.trim(), '1. Run the thing.\n2. Verify the thing.')
  assert.equal(details.ownText.trim(), 'Extra detail.')
  assert.equal(notes.ownText.trim(), '- Be careful.')
  assert.equal(SAMPLE.slice(workflow.ownStart, workflow.ownEnd).trim(), '1. Run the thing.\n2. Verify the thing.')
})

test('formatting inside fenced code blocks does not become headings', () => {
  const raw = '---\nname: fenced\ndescription: test\n---\n\n```md\n## Not a heading\n```\n\n## Real\n\nText.\n'
  const parsed = splitFrontmatter(raw)
  const sections = parseSections(raw, parsed.bodyStart)
  assert.deepEqual(sections.flat.map(node => node.title), ['Real'])
})

test('applySectionEdit updates only the selected heading and its own text', () => {
  const output = applySectionEdit(SAMPLE, 's1', { title: 'Steps', text: '1. New step.\n\n2. Check it.' })
  assert.match(output, /## Steps\n\n1\. New step\.\n\n2\. Check it\.\n\n### Details\n\nExtra detail\./)
  assert.match(output, /description: "Do a demo task\. Use when testing\."/)
  assert.match(output, /## Notes\n\n- Be careful\./)
  const parsed = splitFrontmatter(output)
  const sections = parseSections(output, parsed.bodyStart)
  const workflow = sections.flat.find(node => node.title === 'Steps')
  assert.equal(workflow.ownText.trim(), '1. New step.\n\n2. Check it.')
  assert.equal(workflow.children[0].ownText.trim(), 'Extra detail.')
  assert.equal(sections.roots[0].children[1].ownText.trim(), '- Be careful.')
})

test('section edits preserve CRLF and fail cleanly for unknown or empty headings', () => {
  const crlf = SAMPLE.replace(/\n/g, '\r\n')
  const output = applySectionEdit(crlf, 's3', { title: 'Notes', text: '- Changed.\r\n- Another.' })
  assert.equal(output.replace(/\r\n/g, '').includes('\n'), false)
  assert.match(output, /## Notes\r\n\r\n- Changed\.\r\n- Another\.\r\n$/)
  assert.throws(() => applySectionEdit(SAMPLE, 's99', { title: 'x', text: 'y' }), /找不到这个节点/)
  assert.throws(() => applySectionEdit(SAMPLE, 's3', { title: '   ', text: 'y' }), /标题不能为空/)
})

test('body-only skills stay editable through the synthetic body node', () => {
  const raw = '---\nname: body-only\ndescription: body only\n---\n\nJust some prose.\n'
  const parsed = splitFrontmatter(raw)
  const sections = parseSections(raw, parsed.bodyStart)
  assert.equal(sections.flat.length, 1)
  assert.equal(sections.flat[0].id, 'body')
  const output = applySectionEdit(raw, 'body', { text: 'Replacement prose.' })
  assert.match(output, /---\n\nReplacement prose\.\n$/)
})

test('applyMetaEdits changes only the requested fields and preserves the body', () => {
  const output = applyMetaEdits(SAMPLE, {
    description: 'Updated description: with punctuation.',
    whenToUse: 'Use for updated demos.',
    version: '2.0.0',
  })
  const meta = parseDocumentMeta(output)
  assert.equal(meta.description, 'Updated description: with punctuation.')
  assert.equal(meta.whenToUse, 'Use for updated demos.')
  assert.equal(meta.version, '2.0.0')
  assert.equal(meta.data.license, 'MIT')
  assert.equal(output.slice(splitFrontmatter(output).bodyStart), SAMPLE.slice(splitFrontmatter(SAMPLE).bodyStart))
  const cleared = applyMetaEdits(output, { whenToUse: '', version: '' })
  const clearedMeta = parseDocumentMeta(cleared)
  assert.equal(clearedMeta.whenToUse, '')
  assert.equal(clearedMeta.version, '')
  assert.equal(Object.hasOwn(splitFrontmatter(cleared).data, 'whenToUse'), false)
})

test('metadata edits reject an empty description and preserve CRLF and BOM', () => {
  assert.throws(() => applyMetaEdits(SAMPLE, { description: '  ' }), /描述不能为空/)
  const crlfBom = '\uFEFF' + SAMPLE.replace(/\n/g, '\r\n')
  const output = applyMetaEdits(crlfBom, { version: '1.2.1' })
  assert.equal(output.startsWith('\uFEFF---\r\n'), true)
  assert.equal(output.replace(/\r\n/g, '').includes('\n'), false)
  assert.match(output, /^version: 1\.2\.1/m)
})

test('DSH validation mirrors required fields and invocation switches', () => {
  let parsed = splitFrontmatter(SAMPLE)
  let validation = validateFrontmatter(parsed, 'demo')
  assert.equal(validation.validDsh, true)
  assert.equal(validation.validCodex, true)
  assert.deepEqual(validation.invocation, { modelInvocable: true, userInvocable: true })

  parsed = splitFrontmatter('---\nname: Bad_Name\ndescription: x\n---\n')
  validation = validateFrontmatter(parsed, 'Bad_Name')
  assert.deepEqual(validation.errors, ['INVALID_NAME'])
  assert.equal(validation.validDsh, false)

  parsed = splitFrontmatter('---\nname: ok\ndescription: x\ndisable-model-invocation: true\nuser-invocable: false\n---\n')
  validation = validateFrontmatter(parsed, 'ok')
  assert.deepEqual(validation.invocation, { modelInvocable: false, userInvocable: false })
  assert.equal(validation.validDsh, true)

  parsed = splitFrontmatter('---\nname: ok\ndescription: x\ndisable-model-invocation: "yes"\n---\n')
  validation = validateFrontmatter(parsed, 'ok')
  assert.ok(validation.errors.includes('INVALID_INVOCATION_BOOLEAN'))
  assert.equal(validation.validDsh, false)
})

test('analyzeSkill reports counts, metadata and section tree', () => {
  const analysis = analyzeSkill(SAMPLE, { fallbackName: 'demo-skill' })
  assert.equal(analysis.meta.name, 'demo-skill')
  assert.equal(analysis.meta.version, '1.2.0')
  assert.equal(analysis.sectionCount, 4)
  assert.equal(analysis.tree.length, 1)
  assert.equal(analysis.tree[0].title, 'Demo Skill')
  assert.ok(analysis.charCount > 50)
  assert.equal(analysis.meta.validDsh, true)
})

test('createSkillDocument writes a valid registry-ready SKILL.md', () => {
  const raw = createSkillDocument({
    name: 'my-test-skill',
    description: 'Use when creating a test.',
    whenToUse: 'When tests need a skill.',
    version: '0.1.0',
    body: '## Steps\n\n1. Do it.',
  })
  const meta = parseDocumentMeta(raw)
  assert.equal(meta.name, 'my-test-skill')
  assert.equal(meta.whenToUse, 'When tests need a skill.')
  assert.equal(meta.version, '0.1.0')
  assert.equal(meta.validDsh, true)
  assert.match(raw, /# My Test Skill\n\n## Steps/)
  assert.throws(() => createSkillDocument({ name: 'Bad Name', description: 'x' }), /kebab-case/)
  assert.throws(() => createSkillDocument({ name: 'valid-name', description: '' }), /description/)
})

test('document edits validate frontmatter and cannot rename the skill', () => {
  const ok = applyDocumentEdit(SAMPLE, SAMPLE.replace('Overview sentence.', 'New overview.'), { originalName: 'demo-skill' })
  assert.match(ok, /New overview\./)
  assert.throws(() => applyDocumentEdit(SAMPLE, 'no frontmatter', { originalName: 'demo-skill' }), /frontmatter/)
  assert.throws(
    () => applyDocumentEdit(SAMPLE, SAMPLE.replace('name: demo-skill', 'name: renamed'), { originalName: 'demo-skill' }),
    /不能修改 name/,
  )
  assert.throws(() => applyDocumentEdit(SAMPLE, SAMPLE.replace('description: "Do a demo task. Use when testing."', 'description: ""'), { originalName: 'demo-skill' }), /description/)
})

test('extractProposal pulls out one fenced patch and strips it from visible text', () => {
  const reply = [
    '这段描述可以更明确：',
    '',
    '```skill-patch',
    JSON.stringify({ summary: '让描述更具体', target: 'description', content: 'Use when a demo task needs a deterministic result.' }),
    '```',
    '',
    '要我继续补充流程吗？',
  ].join('\n')
  const result = extractProposal(reply)
  assert.equal(result.proposal.target, 'description')
  assert.equal(result.proposal.content, 'Use when a demo task needs a deterministic result.')
  assert.equal(result.proposal.summary, '让描述更具体')
  assert.match(result.text, /这段描述可以更明确/)
  assert.match(result.text, /要我继续补充流程吗/)
  assert.equal(result.text.includes('skill-patch'), false)
})

test('extractProposal accepts a JSON fence, fills a focused section, and warns on invalid patches', () => {
  const jsonReply = 'Okay.\n\n```json\n' + JSON.stringify({ target: 'section', sectionId: 's3', content: '- Use a checklist.' }) + '\n```\n'
  const section = extractProposal(jsonReply)
  assert.equal(section.proposal.target, 'section')
  assert.equal(section.proposal.sectionId, 's3')
  const focused = extractProposal('```skill-patch\n' + JSON.stringify({ target: 'section', content: '- Focused text.' }) + '\n```', { target: 'section', sectionId: 's2' })
  assert.equal(focused.proposal.sectionId, 's2')
  const invalid = extractProposal('Sorry, here is a bad block.\n\n```skill-patch\n{"target":"section","content":"x"}\n```\n')
  assert.equal(invalid.proposal, null)
  assert.match(invalid.warning, /修改提案/)
  assert.equal(invalid.text.includes('skill-patch'), false)
  const noPatch = extractProposal('Just an answer with a normal ```js\nconst x = 1\n``` block.')
  assert.equal(noPatch.proposal, null)
  assert.match(noPatch.text, /const x = 1/)
})

test('Git remote sanitization never echoes embedded credentials', () => {
  assert.deepEqual(sanitizeGitRemote('https://user:secret@github.com/acme/skills.git'), {
    host: 'github.com',
    slug: 'acme/skills',
    url: 'https://github.com/acme/skills',
  })
  assert.deepEqual(sanitizeGitRemote('git@github.com:acme/skills.git'), {
    host: 'github.com',
    slug: 'acme/skills',
    url: 'https://github.com/acme/skills',
  })
  assert.equal(sanitizeGitRemote('https://gitlab.com/acme/skills.git').slug, '')
  assert.equal(sanitizeGitRemote('not a remote').host, '')
  assert.equal(versionLabel('1.2.0'), 'v1.2.0')
  assert.equal(versionLabel('v1.2.0'), 'v1.2.0')
  assert.equal(versionLabel(''), '')
})
