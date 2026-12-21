import test from 'node:test'
import assert from 'node:assert/strict'
import { promises as fsp } from 'node:fs'
import * as fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import { SkillAtlasService } from '../lib/host/service.js'

const baseSkill = (name, description, body = '## Steps\n\n1. Do it.\n\n## Check\n\nVerify it.') => [
  '---',
  `name: ${name}`,
  `description: "${description}"`,
  'whenToUse: "Use in tests."',
  'version: 1.0.0',
  '---',
  '',
  `# ${name}`,
  '',
  body,
  '',
].join('\n')

test('Host service: scan, detail, local edits, AI proposals, create and permanent delete', async () => {
  const originalEnv = {
    DSH_HOME: process.env.DSH_HOME,
    DSH_AGENTS_HOME: process.env.DSH_AGENTS_HOME,
    CODEX_HOME: process.env.CODEX_HOME,
  }
  const temp = await fsp.mkdtemp(path.join(os.tmpdir(), 'skill-atlas-test-'))
  const dshHome = path.join(temp, 'dsh-home')
  const agentsHome = path.join(temp, 'agents-home')
  const codexHome = path.join(temp, 'codex-home')
  const project = path.join(temp, 'project')
  process.env.DSH_HOME = dshHome
  process.env.DSH_AGENTS_HOME = agentsHome
  process.env.CODEX_HOME = codexHome

  const writeSkill = async (root, folder, content) => {
    const dir = path.join(root, folder)
    await fsp.mkdir(dir, { recursive: true })
    const file = path.join(dir, 'SKILL.md')
    await fsp.writeFile(file, content, 'utf8')
    return file
  }

  try {
    await fsp.mkdir(project, { recursive: true })
    // Put a .git directory marker so the workspace itself becomes the project root.
    await fsp.mkdir(path.join(project, '.git'), { recursive: true })
    const sharedPath = await writeSkill(path.join(project, '.dsh', 'skills'), 'shared-skill', baseSkill('shared-skill', 'Shared DSH skill'))
    await writeSkill(path.join(agentsHome, 'skills'), 'both-skill', baseSkill('both-skill', 'Shared by both apps'))
    await writeSkill(path.join(codexHome, 'skills'), 'codex-only', baseSkill('codex-only', 'Legacy Codex skill'))
    await writeSkill(path.join(codexHome, 'skills', '.system'), 'system-skill', baseSkill('system-skill', 'Bundled Codex skill'))
    const builtinPath = path.join(temp, 'engine-builtin', 'SKILL.md')
    await fsp.mkdir(path.dirname(builtinPath), { recursive: true })
    await fsp.writeFile(builtinPath, baseSkill('builtin-demo', 'A read-only engine skill'), 'utf8')

    const llmCalls = []
    const model = { provider: 'fake-provider', model: 'fake-model', reasoningEffort: 'high' }
    const fakeCtx = {
      get(key) {
        if (key === 'workingDirectory') return { defaultDirectory: project }
        if (key === 'skills') {
          return {
            async list() {
              return [{
                name: 'builtin-demo',
                description: 'A read-only engine skill',
                path: builtinPath,
                source: 'bundled',
                provider: 'fake-bundled',
                invocation: { modelInvocable: true, userInvocable: true },
              }]
            },
          }
        }
        if (key === 'agentDefaultModel') return { currentSelection: () => model }
        if (key === 'llm') {
          return {
            async *stream(options) {
              llmCalls.push(options)
              const lastText = options.messages.at(-1)?.content?.[0]?.text
              if (lastText === '__BLOCK_END_ONLY__') {
                yield { type: 'block-end', index: 0, block: { type: 'text', text: '块结束回答。' } }
                yield { type: 'finish', reason: { kind: 'stop' } }
                return
              }
              if (lastText === '__EMPTY_MAX_TOKENS__') {
                yield { type: 'finish', reason: { kind: 'max-tokens' } }
                return
              }
              const reply = '我会先让描述更具体：\n\n```skill-patch\n'
                + JSON.stringify({ summary: 'Tighten the description', target: 'description', content: 'Use when this integration test needs a precise Skill description.' })
                + '\n```\n\n确认后才会写入文件。'
              yield { type: 'text-delta', index: 0, text: reply }
              yield { type: 'finish', reason: { kind: 'stop' } }
            },
          }
        }
        return undefined
      },
    }
    const service = new SkillAtlasService(fakeCtx)

    const catalog = await service.catalog({ online: false })
    assert.equal(catalog.ok, true)
    assert.equal(catalog.stats.total, 5)
    assert.equal(catalog.stats.editable, 3)
    assert.equal(catalog.stats.readonly, 2)
    assert.equal(catalog.stats.dsh, 3) // shared-skill, both-skill, builtin-demo
    assert.equal(catalog.stats.codex, 3) // both-skill, codex-only, system-skill (codex legacy .system)
    const names = catalog.skills.map(skill => skill.name)
    assert.deepEqual(new Set(names), new Set(['shared-skill', 'both-skill', 'codex-only', 'system-skill', 'builtin-demo']))
    const shared = catalog.skills.find(skill => skill.name === 'shared-skill')
    assert.equal(shared.dshUsable, true)
    assert.equal(shared.codexUsable, false)
    assert.equal(shared.editable, true)
    assert.equal(shared.git.status, 'not-git')
    const both = catalog.skills.find(skill => skill.name === 'both-skill')
    assert.equal(both.dshUsable, true)
    assert.equal(both.codexUsable, true)
    const builtin = catalog.skills.find(skill => skill.name === 'builtin-demo')
    assert.equal(builtin.editable, false)
    assert.equal(builtin.dshUsable, true)
    assert.equal(builtin.git.status, 'builtin')
    const system = catalog.skills.find(skill => skill.name === 'system-skill')
    assert.equal(system.editable, false)
    assert.equal(system.codexUsable, true)
    assert.equal(catalog.createRoots.some(root => root.key === 'user-agents'), true)

    const detail = await service.detail(shared.primaryPath)
    assert.equal(detail.raw, fs.readFileSync(sharedPath, 'utf8'))
    assert.equal(detail.meta.version, '1.0.0')
    assert.equal(detail.editable, true)
    assert.equal(detail.tree.length, 1)
    assert.deepEqual(detail.tree[0].children.map(node => node.title), ['Steps', 'Check'])
    assert.equal(detail.resources.fileCount, 0)

    // Metadata edit + optimistic revision guard.
    const savedMeta = await service.saveMeta({
      path: detail.path,
      revision: detail.revision,
      updates: { description: 'A clearer description.', version: '1.1.0' },
    })
    assert.equal(savedMeta.skill.meta.description, 'A clearer description.')
    assert.equal(savedMeta.skill.meta.version, '1.1.0')
    assert.notEqual(savedMeta.skill.revision, detail.revision)
    await assert.rejects(
      () => service.saveMeta({ path: detail.path, revision: detail.revision, updates: { version: '9' } }),
      error => error.code === 'conflict' && error.status === 409,
    )

    // Section edit must not touch its sibling or the frontmatter.
    const beforeSection = savedMeta.skill.raw
    const stepsNode = savedMeta.skill.tree[0].children[0]
    const savedSection = await service.saveSection({
      path: detail.path,
      revision: savedMeta.skill.revision,
      sectionId: stepsNode.id,
      title: 'Workflow',
      text: '1. New step.\n2. Verify it.',
    })
    assert.equal(savedSection.skill.tree[0].children[0].title, 'Workflow')
    assert.equal(savedSection.skill.tree[0].children[0].text, '1. New step.\n2. Verify it.')
    assert.equal(savedSection.skill.tree[0].children[1].title, 'Check')
    assert.match(savedSection.skill.raw, /description: A clearer description\./)
    assert.notEqual(savedSection.skill.raw, beforeSection)

    // Whole-document validation and the name-immutable rule.
    await assert.rejects(
      () => service.saveDocument({
        path: detail.path,
        revision: savedSection.skill.revision,
        content: savedSection.skill.raw.replace('name: shared-skill', 'name: renamed-skill'),
      }),
      error => error.code === 'name-immutable',
    )
    await assert.rejects(
      () => service.saveDocument({ path: detail.path, revision: savedSection.skill.revision, content: 'no frontmatter' }),
      error => error.code === 'missing-frontmatter',
    )

    // Read-only engine entries are visible but cannot be modified or deleted.
    await assert.rejects(
      () => service.saveMeta({ path: builtinPath, revision: 'whatever', updates: { version: '2.0.0' } }),
      error => error.code === 'readonly-skill',
    )
    await assert.rejects(
      () => service.delete({ name: 'builtin-demo', confirmName: 'builtin-demo', paths: [builtinPath] }),
      error => error.code === 'no-deletable-copies',
    )

    // New Skill in the shared Agent directory.
    const created = await service.create({
      name: 'fresh-skill',
      description: 'Use when a fresh test Skill is needed.',
      whenToUse: 'Only in the service integration test.',
      version: '0.1.0',
      rootKey: 'user-agents',
      body: '## Steps\n\n1. Write.\n2. Verify.',
    })
    assert.equal(created.name, 'fresh-skill')
    assert.equal(created.skill.meta.validDsh, true)
    assert.equal(created.path, path.join(agentsHome, 'skills', 'fresh-skill', 'SKILL.md'))
    assert.equal(fs.existsSync(created.path), true)
    await assert.rejects(
      () => service.create({ name: 'fresh-skill', description: 'duplicate', rootKey: 'user-agents' }),
      error => error.code === 'name-exists',
    )
    await assert.rejects(
      () => service.create({ name: 'Bad Name', description: 'x', rootKey: 'user-agents' }),
      error => error.code === 'bad-name',
    )
    const afterCreate = await service.catalog({ online: false })
    const fresh = afterCreate.skills.find(skill => skill.name === 'fresh-skill')
    assert.equal(fresh.dshUsable, true)
    assert.equal(fresh.codexUsable, true)

    // The same Skill in a second location is one logical row. Both writable
    // copies are offered for deletion and disappear together when selected.
    const freshDuplicateDir = path.join(codexHome, 'skills', 'fresh-skill')
    await fsp.mkdir(freshDuplicateDir, { recursive: true })
    await fsp.copyFile(created.path, path.join(freshDuplicateDir, 'SKILL.md'))
    const afterDuplicate = await service.catalog({ online: false })
    const freshGroup = afterDuplicate.skills.find(skill => skill.name === 'fresh-skill')
    assert.equal(freshGroup.copies.length, 2)
    assert.deepEqual(new Set(freshGroup.copies.map(copy => copy.rootKey)), new Set(['user-agents', 'codex-legacy']))
    assert.equal(freshGroup.dshUsable, true)
    assert.equal(freshGroup.codexUsable, true)

    // AI chat is proposal-only until explicitly applied.
    const freshDetail = await service.detail(fresh.primaryPath)
    const chat = await service.chat({
      path: freshDetail.path,
      messages: [],
      text: '请把描述改得更具体。',
      focus: null,
      signal: undefined,
    })
    assert.equal(llmCalls.length, 1)
    assert.equal(llmCalls[0].provider, 'fake-provider')
    assert.equal(llmCalls[0].model, 'fake-model')
    assert.equal(llmCalls[0].reasoningEffort, 'high')
    assert.equal(llmCalls[0].maxTokens, undefined)
    assert.equal(llmCalls[0].temperature, undefined)
    assert.match(llmCalls[0].system, /skill_atlas_context/)
    assert.match(llmCalls[0].messages.at(-1).content[0].text, /请把描述改得更具体/)
    assert.equal(chat.reply.includes('skill-patch'), false)
    assert.equal(chat.proposal.target, 'description')
    assert.equal(fs.readFileSync(freshDetail.path, 'utf8'), freshDetail.raw, 'chat must not write the file')
    // Assistant history must use DSH's ModelMessageSource shape. A missing
    // source made llm.stream crash reading source.replayState on the second
    // turn (the first turn had no history).
    const followup = await service.chat({
      path: freshDetail.path,
      messages: [
        { id: 'user-history-1', role: 'user', text: '请把描述改得更具体。' },
        { id: 'assistant-history-1', role: 'assistant', text: chat.reply, provider: 'fake-provider', model: 'fake-model' },
      ],
      text: '请再短一点。',
      focus: null,
      signal: undefined,
    })
    assert.equal(followup.ok, true)
    assert.equal(llmCalls.length, 2)
    const assistantHistory = llmCalls[1].messages.find(item => item.role === 'assistant')
    assert.ok(assistantHistory, 'assistant history must be sent as a model message')
    assert.equal(assistantHistory.id, 'assistant-history-1')
    assert.deepEqual(assistantHistory.source, { kind: 'model', provider: 'fake-provider', model: 'fake-model' })
    assert.deepEqual(assistantHistory.content, [{ type: 'text', text: chat.reply }])
    const legacy = await service.chat({
      path: freshDetail.path,
      messages: [{ id: 'old-assistant', role: 'assistant', text: '旧消息' }],
      text: '继续。',
      focus: null,
      signal: undefined,
    })
    assert.equal(legacy.ok, true)
    assert.equal(llmCalls.length, 3)
    const legacyAssistant = llmCalls[2].messages.find(item => item.role === 'assistant')
    assert.equal(legacyAssistant.id, 'old-assistant')
    assert.deepEqual(legacyAssistant.source, { kind: 'model', provider: 'fake-provider', model: 'fake-model' })
    // Some adapters/streams finalize a text block only with block-end; accept
    // that authoritative text too instead of reporting an empty reply.
    const blockEnd = await service.chat({
      path: freshDetail.path,
      messages: [],
      text: '__BLOCK_END_ONLY__',
      focus: null,
      signal: undefined,
    })
    assert.equal(blockEnd.reply, '块结束回答。')
    assert.equal(blockEnd.proposal, null)
    // When the provider reports max-tokens before any visible text, give a
    // precise recovery hint rather than the generic empty-reply error.
    await assert.rejects(
      () => service.chat({
        path: freshDetail.path,
        messages: [],
        text: '__EMPTY_MAX_TOKENS__',
        focus: null,
        signal: undefined,
      }),
      error => error.code === 'empty-result' && /长度预算/.test(error.message),
    )
    const applied = await service.applyProposal({
      path: freshDetail.path,
      revision: freshDetail.revision,
      proposal: chat.proposal,
    })
    assert.equal(applied.skill.meta.description, 'Use when this integration test needs a precise Skill description.')
    await assert.rejects(
      () => service.applyProposal({ path: freshDetail.path, revision: freshDetail.revision, proposal: chat.proposal }),
      error => error.code === 'conflict',
    )

    // Deleting the freshly created Skill removes its whole directory.
    await assert.rejects(
      () => service.delete({ name: 'fresh-skill', confirmName: 'wrong', paths: [applied.skill.path] }),
      error => error.code === 'confirm-mismatch',
    )
    const deleted = await service.delete({
      name: 'fresh-skill',
      confirmName: 'fresh-skill',
      paths: freshGroup.copies.map(copy => copy.path),
    })
    assert.equal(deleted.ok, true)
    assert.equal(deleted.deleted.length, 2)
    assert.equal(fs.existsSync(path.dirname(applied.skill.path)), false)
    assert.equal(fs.existsSync(freshDuplicateDir), false)

    // Git: dirty path scoping, non-GitHub remotes, and non-git folders.
    const repo = path.join(temp, 'git-repo')
    await fsp.mkdir(repo, { recursive: true })
    await writeSkill(path.join(repo, '.dsh', 'skills'), 'git-skill', baseSkill('git-skill', 'A Git skill'))
    await fsp.writeFile(path.join(repo, 'README.md'), 'root\n', 'utf8')
    const git = (...args) => execFileSync('git', ['-C', repo, ...args], { stdio: 'pipe', env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } })
    git('init', '-q', '-b', 'main')
    git('config', 'user.email', 'skill-atlas@example.invalid')
    git('config', 'user.name', 'Skill Atlas Test')
    git('add', '.')
    git('commit', '-q', '-m', 'initial')
    git('remote', 'add', 'origin', 'https://github.com/acme/skills.git')
    git('update-ref', 'refs/remotes/origin/main', 'HEAD')
    git('branch', '--set-upstream-to=origin/main', 'main')
    const gitSkillDir = path.join(repo, '.dsh', 'skills', 'git-skill')
    const clean = await service.gitInfo({
      entryPath: gitSkillDir,
      path: path.join(gitSkillDir, 'SKILL.md'),
      protected: false,
      isFlat: false,
    }, { online: false })
    assert.equal(clean.status, 'unverified')
    assert.equal(clean.dirty, false)
    assert.equal(clean.repo, 'acme/skills')
    await fsp.appendFile(path.join(gitSkillDir, 'SKILL.md'), '\n\nExtra local line.\n', 'utf8')
    await fsp.appendFile(path.join(repo, 'README.md'), 'unrelated change\n', 'utf8')
    const dirty = await service.gitInfo({
      entryPath: gitSkillDir,
      path: path.join(gitSkillDir, 'SKILL.md'),
      protected: false,
      isFlat: false,
    }, { online: false })
    assert.equal(dirty.status, 'dirty')
    assert.equal(dirty.dirty, true)
    git('remote', 'set-url', 'origin', 'https://gitlab.com/acme/skills.git')
    const nonGithub = await service.gitInfo({
      entryPath: gitSkillDir,
      path: path.join(gitSkillDir, 'SKILL.md'),
      protected: false,
      isFlat: false,
    }, { online: false })
    assert.equal(nonGithub.status, 'not-github')
    const standalone = await service.gitInfo({
      entryPath: path.dirname(sharedPath),
      path: sharedPath,
      protected: false,
      isFlat: false,
    }, { online: false })
    // shared-skill lives under project/.git (a directory marker, not a real repo)
    // so a failed rev-parse is expected to yield not-git or an unknown status without throwing.
    assert.ok(['not-git', 'unknown'].includes(standalone.status))
  } finally {
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    await fsp.rm(temp, { recursive: true, force: true }).catch(() => {})
  }
})
