import test from 'node:test'
import assert from 'node:assert/strict'
import { promises as fsp } from 'node:fs'
import * as fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import {
  GitHubInstaller,
  collectSkillFiles,
  findManifestPaths,
  parseGitHubLink,
  resolveGitHubRef,
} from '../lib/host/installer.js'

const SKILL = (name, description) => [
  '---',
  `name: ${name}`,
  `description: "${description}"`,
  'version: 1.2.3',
  '---',
  '',
  `# ${name}`,
  '',
  '## Steps',
  '',
  '1. Read the inputs.',
  '2. Do the work.',
  '',
].join('\n')

function git(cwd, ...args) {
  return execFileSync('git', ['-C', cwd, ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  }).trim()
}

async function writeSkill(root, relative, content) {
  const dir = path.join(root, ...relative.split('/'))
  await fsp.mkdir(dir, { recursive: true })
  await fsp.writeFile(path.join(dir, 'SKILL.md'), content, 'utf8')
  return dir
}

async function createLocalRemotes(base) {
  const collection = path.join(base, 'skill-repo')
  const rootSkill = path.join(base, 'root-skill')
  await fsp.mkdir(collection, { recursive: true })
  await fsp.mkdir(rootSkill, { recursive: true })
  for (const repo of [collection, rootSkill]) {
    git(repo, 'init', '-q', '-b', 'main')
    git(repo, 'config', 'user.email', 'skill-atlas@example.invalid')
    git(repo, 'config', 'user.name', 'Skill Atlas Test')
  }

  const alpha = await writeSkill(collection, 'collection/alpha', SKILL('alpha-skill', 'Use alpha for tests.'))
  await writeSkill(collection, 'collection/beta', SKILL('beta-skill', 'Use beta for tests.'))
  await writeSkill(collection, 'collection/broken', '---\nname: broken-skill\n---\n\nNo description.\n')
  await writeSkill(collection, 'collection/conflict', SKILL('existing-skill', 'Conflicts with an existing Skill.'))
  await writeSkill(collection, 'collection/dupe-one', SKILL('duplicate-skill', 'First duplicate.'))
  await writeSkill(collection, 'collection/dupe-two', SKILL('duplicate-skill', 'Second duplicate.'))
  await writeSkill(collection, 'other/unrelated', SKILL('unrelated-skill', 'Outside the requested scope.'))
  await fsp.mkdir(path.join(alpha, 'references'), { recursive: true })
  await fsp.writeFile(path.join(alpha, 'references', 'guide.md'), '# Guide\n\nA reference.\n', 'utf8')
  await fsp.mkdir(path.join(alpha, 'scripts'), { recursive: true })
  await fsp.writeFile(path.join(alpha, 'scripts', 'run.js'), 'console.log("not executed")\n', 'utf8')
  await fsp.writeFile(path.join(collection, 'README.md'), '# Collection\n', 'utf8')
  await fsp.writeFile(path.join(collection, 'collection', 'notes.md'), 'not a skill root\n', 'utf8')

  // A symlink must never be copied into an installed Skill. Symlink creation
  // needs extra privileges on some Windows setups, so this assertion is
  // conditional on the filesystem permitting it.
  let symlinkCreated = false
  const outside = path.join(base, 'outside-secret.txt')
  await fsp.writeFile(outside, 'outside secret\n', 'utf8')
  try {
    await fsp.symlink(outside, path.join(alpha, 'outside-link.txt'), 'file')
    symlinkCreated = true
  } catch {}

  git(collection, 'add', '.')
  git(collection, 'commit', '-q', '-m', 'collection skills')

  await writeSkill(rootSkill, 'skills/root-demo', SKILL('root-demo', 'A root Skill in its own repo.'))
  // Move the skill to the repo root: this is the common single-skill repository layout.
  await fsp.rename(path.join(rootSkill, 'skills', 'root-demo', 'SKILL.md'), path.join(rootSkill, 'SKILL.md'))
  await fsp.rmdir(path.join(rootSkill, 'skills', 'root-demo'))
  await fsp.rmdir(path.join(rootSkill, 'skills'))
  await fsp.mkdir(path.join(rootSkill, 'scripts'), { recursive: true })
  await fsp.writeFile(path.join(rootSkill, 'scripts', 'helper.sh'), '#!/bin/sh\necho helper\n', 'utf8')
  git(rootSkill, 'add', '.')
  git(rootSkill, 'commit', '-q', '-m', 'root skill')

  // A slash-containing branch and a tag exercise URL reference resolution.
  git(collection, 'checkout', '-q', '-b', 'feature/with/slash')
  await fsp.writeFile(path.join(collection, 'collection', 'alpha', 'branch-marker.txt'), 'slash branch\n', 'utf8')
  git(collection, 'add', '.')
  git(collection, 'commit', '-q', '-m', 'slash branch')
  git(collection, 'checkout', '-q', 'main')
  git(collection, 'tag', 'v1.0.0')
  return { collection, rootSkill, alpha, symlinkCreated }
}

test('parseGitHubLink accepts repo, tree, blob and raw links and strips query/hash', () => {
  assert.deepEqual(
    parseGitHubLink('https://github.com/acme/skills'),
    { hostType: 'github', owner: 'acme', repo: 'skills', mode: 'repo', remainder: [], canonicalUrl: 'https://github.com/acme/skills' },
  )
  assert.equal(parseGitHubLink('https://www.github.com/acme/skills.git/').repo, 'skills')
  const tree = parseGitHubLink('https://github.com/acme/skills/tree/main/skills/pdf?plain=1#L10')
  assert.equal(tree.mode, 'tree')
  assert.deepEqual(tree.remainder, ['main', 'skills', 'pdf'])
  const blob = parseGitHubLink('https://github.com/acme/skills/blob/v1.2.0/skills/pdf/SKILL.md')
  assert.equal(blob.mode, 'blob')
  assert.deepEqual(blob.remainder, ['v1.2.0', 'skills', 'pdf', 'SKILL.md'])
  const raw = parseGitHubLink('https://raw.githubusercontent.com/acme/skills/main/skills/pdf/SKILL.md')
  assert.equal(raw.mode, 'raw')
  assert.deepEqual(raw.remainder, ['main', 'skills', 'pdf', 'SKILL.md'])
  assert.equal(parseGitHubLink('https://github.com/acme/skills/tree/main/a%20b').remainder.at(-1), 'a b')
})

test('parseGitHubLink rejects non-GitHub, insecure, credentialed and traversal links', () => {
  const invalid = [
    'https://gitlab.com/acme/skills',
    'http://github.com/acme/skills',
    'https://user:secret@github.com/acme/skills',
    'not a url',
    'https://github.com/acme',
    'https://github.com/acme/skills/issues',
    'https://github.com/acme/skills/tree/main/foo%2F..%2Fevil',
    'https://raw.githubusercontent.com/acme/skills/main',
    'https://example.com/github.com/acme/skills',
  ]
  for (const value of invalid) assert.throws(() => parseGitHubLink(value), error => error.code === 'invalid-github-url', value)
})

test('resolveGitHubRef resolves default branch, slash refs and tags without network', () => {
  const remote = {
    defaultBranch: 'main',
    refs: [
      { name: 'main', type: 'branch' },
      { name: 'feature/with/slash', type: 'branch' },
      { name: 'v1.0.0', type: 'tag' },
    ],
  }
  const repo = parseGitHubLink('https://github.com/acme/skills')
  assert.deepEqual(resolveGitHubRef(repo, remote), { mode: 'tree', ref: 'main', refKind: 'branch', path: '', commit: null })
  const slash = parseGitHubLink('https://github.com/acme/skills/tree/feature/with/slash/collection/alpha')
  assert.deepEqual(resolveGitHubRef(slash, remote), { mode: 'tree', ref: 'feature/with/slash', refKind: 'branch', path: 'collection/alpha', commit: null })
  const tag = parseGitHubLink('https://github.com/acme/skills/blob/v1.0.0/collection/alpha/SKILL.md')
  assert.equal(resolveGitHubRef(tag, remote).path, 'collection/alpha/SKILL.md')
  const sha = 'a'.repeat(40)
  const pinned = parseGitHubLink(`https://github.com/acme/skills/tree/${sha}/collection/alpha`)
  assert.equal(resolveGitHubRef(pinned, remote).commit, sha)
  const unknown = parseGitHubLink('https://github.com/acme/skills/tree/does-not-exist/collection')
  assert.throws(() => resolveGitHubRef(unknown, remote), error => error.code === 'unknown-ref')
})

test('findManifestPaths respects scope, direct skills, file links and missing paths', () => {
  const files = ['README.md', 'SKILL.md', 'skills/a/SKILL.md', 'skills/a/refs/x.md', 'skills/b/nested/SKILL.md', 'skills/notes.md']
  assert.deepEqual(findManifestPaths(files, { mode: 'tree', path: '' }), ['SKILL.md'])
  assert.deepEqual(findManifestPaths([...files].filter(file => file !== 'SKILL.md'), { mode: 'tree', path: 'skills' }), ['skills/a/SKILL.md', 'skills/b/nested/SKILL.md'])
  assert.deepEqual(findManifestPaths(files, { mode: 'tree', path: 'skills/a' }), ['skills/a/SKILL.md'])
  assert.deepEqual(findManifestPaths(files, { mode: 'blob', path: 'skills/a/SKILL.md' }), ['skills/a/SKILL.md'])
  assert.throws(() => findManifestPaths(files, { mode: 'tree', path: 'missing' }), error => error.code === 'path-not-found')
  assert.throws(() => findManifestPaths(files, { mode: 'blob', path: 'skills/a/refs/x.md' }), error => error.code === 'not-a-skill')
  assert.throws(() => findManifestPaths(files, { mode: 'tree', path: 'skills/notes.md' }), error => error.code === 'not-a-skill')
})

test('GitHubInstaller inspects local Git remotes, resolves refs and marks conflicts/invalid entries', async () => {
  const base = await fsp.mkdtemp(path.join(os.tmpdir(), 'skill-atlas-installer-test-'))
  try {
    const { collection, rootSkill, symlinkCreated } = await createLocalRemotes(base)
    const urls = { 'skill-repo': collection, 'root-skill': rootSkill }
    const installer = new GitHubInstaller({
      tempParent: base,
      cloneUrlFor: (_owner, repo) => urls[repo] || path.join(base, 'missing'),
    })
    const existingNames = new Set(['existing-skill'])
    const existingInfo = new Map([['existing-skill', {
      copies: [{ path: 'C:/skills/existing-skill/SKILL.md', editable: true }],
      editable: true,
    }]])
    const result = await installer.inspect('https://github.com/acme/skill-repo/tree/main/collection', { existingNames, existingInfo })
    assert.equal(result.source.repo, 'acme/skill-repo')
    assert.equal(result.source.ref, 'main')
    assert.equal(result.source.path, 'collection')
    assert.match(result.source.commit, /^[0-9a-f]{40}$/)
    assert.equal(result.totalFound, 6)
    assert.equal(result.truncated, false)
    const byId = Object.fromEntries(result.skills.map(skill => [skill.id, skill]))
    assert.deepEqual(Object.keys(byId).sort(), [
      'collection/alpha/SKILL.md',
      'collection/beta/SKILL.md',
      'collection/broken/SKILL.md',
      'collection/conflict/SKILL.md',
      'collection/dupe-one/SKILL.md',
      'collection/dupe-two/SKILL.md',
    ])
    assert.equal(byId['collection/alpha/SKILL.md'].name, 'alpha-skill')
    assert.equal(byId['collection/alpha/SKILL.md'].installable, true)
    assert.equal(byId['collection/alpha/SKILL.md'].fileCount, 3) // SKILL.md + guide.md + run.js (+ optional symlink, never counted)
    assert.match(byId['collection/alpha/SKILL.md'].skillMdPreview, /Use alpha for tests/)
    assert.equal(byId['collection/alpha/SKILL.md'].skillMdTruncated, false)
    assert.ok(byId['collection/alpha/SKILL.md'].files.some(file => file.path === 'references/guide.md'))
    assert.equal(byId['collection/alpha/SKILL.md'].fileListTruncated, false)
    if (symlinkCreated) assert.equal(byId['collection/alpha/SKILL.md'].symlinksSkipped, 1)
    assert.equal(byId['collection/broken/SKILL.md'].valid, false)
    assert.ok(byId['collection/broken/SKILL.md'].errors.includes('MISSING_DESCRIPTION'))
    assert.equal(byId['collection/broken/SKILL.md'].installable, false)
    assert.equal(byId['collection/conflict/SKILL.md'].hasConflict, true)
    assert.deepEqual(byId['collection/conflict/SKILL.md'].conflictPaths, ['C:/skills/existing-skill/SKILL.md'])
    assert.equal(byId['collection/conflict/SKILL.md'].installable, false)
    assert.equal(byId['collection/dupe-one/SKILL.md'].duplicateInSource, true)
    assert.equal(byId['collection/dupe-two/SKILL.md'].duplicateInSource, true)
    assert.equal(byId['collection/dupe-one/SKILL.md'].installable, false)

    const rootResult = await installer.inspect('https://github.com/acme/root-skill', { existingNames })
    assert.equal(rootResult.source.ref, 'main')
    assert.equal(rootResult.source.path, '')
    assert.equal(rootResult.skills.length, 1)
    assert.equal(rootResult.skills[0].id, 'SKILL.md')
    assert.equal(rootResult.skills[0].dir, '.')
    assert.equal(rootResult.skills[0].name, 'root-demo')
    assert.equal(rootResult.skills[0].installable, true)
    assert.ok(rootResult.skills[0].fileCount >= 2) // SKILL.md + scripts/helper.sh

    const rawUrl = 'https://raw.githubusercontent.com/acme/skill-repo/main/collection/alpha/SKILL.md'
    const rawResult = await installer.inspect(rawUrl, { existingNames })
    assert.equal(rawResult.skills.length, 1)
    assert.equal(rawResult.skills[0].name, 'alpha-skill')

    const blobResult = await installer.inspect(
      'https://github.com/acme/skill-repo/blob/main/collection/alpha/SKILL.md?plain=1',
      { existingNames },
    )
    assert.equal(blobResult.skills.length, 1)
    assert.equal(blobResult.source.mode, 'blob')

    const slashResult = await installer.inspect(
      'https://github.com/acme/skill-repo/tree/feature/with/slash/collection/alpha',
      { existingNames },
    )
    assert.equal(slashResult.source.ref, 'feature/with/slash')
    assert.equal(slashResult.source.path, 'collection/alpha')
    assert.equal(slashResult.skills.length, 1)
    assert.equal(slashResult.skills[0].name, 'alpha-skill')

    const tagResult = await installer.inspect(
      'https://github.com/acme/skill-repo/tree/v1.0.0/collection/alpha',
      { existingNames },
    )
    assert.equal(tagResult.source.refKind, 'tag')
    assert.equal(tagResult.source.ref, 'v1.0.0')

    await assert.rejects(
      () => installer.inspect('https://github.com/acme/skill-repo/tree/main/no-such-place', { existingNames }),
      error => error.code === 'path-not-found',
    )
    await assert.rejects(
      () => installer.inspect('https://github.com/acme/skill-repo/blob/main/README.md', { existingNames }),
      error => error.code === 'not-a-skill',
    )
    await assert.rejects(
      () => installer.inspect('https://github.com/acme/missing-repo', { existingNames }),
      error => error.code === 'repo-unreachable',
    )
    const abortController = new AbortController()
    abortController.abort()
    await assert.rejects(
      () => installer.inspect('https://github.com/acme/skill-repo', { signal: abortController.signal }),
      error => error.code === 'cancelled',
    )
  } finally {
    await fsp.rm(base, { recursive: true, force: true }).catch(() => {})
  }
})

test('GitHubInstaller.install copies selected skills atomically and skips symlinks/.git', async () => {
  const base = await fsp.mkdtemp(path.join(os.tmpdir(), 'skill-atlas-install-action-test-'))
  try {
    const { collection, rootSkill, symlinkCreated } = await createLocalRemotes(base)
    const urls = { 'skill-repo': collection, 'root-skill': rootSkill }
    const installer = new GitHubInstaller({
      tempParent: base,
      cloneUrlFor: (_owner, repo) => urls[repo] || path.join(base, 'missing'),
    })
    const existingNames = new Set(['existing-skill'])
    const inspection = await installer.inspect('https://github.com/acme/skill-repo/tree/main/collection', { existingNames })
    const byId = Object.fromEntries(inspection.skills.map(skill => [skill.id, skill]))
    const alphaId = 'collection/alpha/SKILL.md'
    const betaId = 'collection/beta/SKILL.md'
    const dest = path.join(base, 'install-root')
    const result = await installer.install({
      url: 'https://github.com/acme/skill-repo/tree/main/collection',
      candidateIds: [alphaId, betaId],
      expectedCommit: inspection.source.commit,
      existingNames,
      destinationDir: dest,
    })
    assert.deepEqual(result.installed.map(item => item.name), ['alpha-skill', 'beta-skill'])
    assert.equal(
      fs.readFileSync(path.join(dest, 'alpha-skill', 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n'),
      SKILL('alpha-skill', 'Use alpha for tests.'),
    )
    assert.equal(
      fs.readFileSync(path.join(dest, 'alpha-skill', 'references', 'guide.md'), 'utf8').replace(/\r\n/g, '\n'),
      '# Guide\n\nA reference.\n',
    )
    assert.equal(fs.existsSync(path.join(dest, 'alpha-skill', 'scripts', 'run.js')), true)
    if (symlinkCreated) assert.equal(fs.existsSync(path.join(dest, 'alpha-skill', 'outside-link.txt')), false)
    assert.equal(fs.existsSync(path.join(dest, 'beta-skill', 'SKILL.md')), true)
    assert.equal(fs.existsSync(path.join(dest, 'broken-skill')), false)
    // A temporary clone directory is always cleaned up.
    assert.equal((await fsp.readdir(base)).filter(name => name.startsWith('dsh-skill-atlas-install-')).length, 0)

    // After installation the same names conflict.
    const after = await installer.inspect('https://github.com/acme/skill-repo/tree/main/collection', {
      existingNames: new Set([...existingNames, 'alpha-skill', 'beta-skill']),
    })
    assert.equal(after.skills.find(skill => skill.name === 'alpha-skill').installable, false)
    assert.equal(after.skills.find(skill => skill.name === 'alpha-skill').hasConflict, true)
    await assert.rejects(
      () => installer.install({
        url: 'https://github.com/acme/skill-repo/tree/main/collection',
        candidateIds: [alphaId],
        expectedCommit: inspection.source.commit,
        existingNames,
        destinationDir: dest,
      }),
      error => error.code === 'name-exists',
    )
    // A stale preview commit is rejected before copying.
    await assert.rejects(
      () => installer.install({
        url: 'https://github.com/acme/skill-repo/tree/main/collection',
        candidateIds: [alphaId],
        expectedCommit: '0'.repeat(40),
        existingNames,
        destinationDir: path.join(base, 'other-root'),
      }),
      error => error.code === 'repo-changed',
    )
    assert.equal(fs.existsSync(path.join(base, 'other-root')), false)
    // Invalid candidates never reach the destination.
    await assert.rejects(
      () => installer.install({
        url: 'https://github.com/acme/skill-repo/tree/main/collection',
        candidateIds: ['collection/broken/SKILL.md'],
        expectedCommit: inspection.source.commit,
        existingNames,
        destinationDir: dest,
      }),
      error => error.code === 'not-installable',
    )
    assert.equal(fs.existsSync(path.join(dest, 'broken-skill')), false)
    assert.equal(fs.existsSync(path.join(dest, 'alpha-skill', 'SKILL.md')), true)

    // Root-level skill repo: install without copying the Git metadata directory.
    const rootInspection = await installer.inspect('https://github.com/acme/root-skill', { existingNames })
    const rootDest = path.join(base, 'root-install')
    const rootInstall = await installer.install({
      url: 'https://github.com/acme/root-skill',
      candidateIds: ['SKILL.md'],
      expectedCommit: rootInspection.source.commit,
      existingNames,
      destinationDir: rootDest,
    })
    assert.equal(rootInstall.installed[0].name, 'root-demo')
    assert.equal(fs.existsSync(path.join(rootDest, 'root-demo', 'SKILL.md')), true)
    assert.equal(fs.existsSync(path.join(rootDest, 'root-demo', 'scripts', 'helper.sh')), true)
    assert.equal(fs.existsSync(path.join(rootDest, 'root-demo', '.git')), false)
    assert.equal(fs.existsSync(path.join(rootDest, 'root-demo', 'scripts', 'run.js')), false)
    assert.equal(typeof byId[alphaId].fileCount, 'number')
  } finally {
    await fsp.rm(base, { recursive: true, force: true }).catch(() => {})
  }
})

test('collectSkillFiles and inspect enforce size limits', async () => {
  const base = await fsp.mkdtemp(path.join(os.tmpdir(), 'skill-atlas-install-limits-test-'))
  try {
    const repo = path.join(base, 'repo')
    await fsp.mkdir(path.join(repo, 'big', 'assets'), { recursive: true })
    await fsp.writeFile(path.join(repo, 'big', 'SKILL.md'), SKILL('big-skill', 'A big test skill.'), 'utf8')
    await fsp.writeFile(path.join(repo, 'big', 'assets', 'large.bin'), Buffer.alloc(4096, 1))
    await fsp.writeFile(path.join(repo, 'big', 'assets', 'large2.bin'), Buffer.alloc(4096, 1))
    const scan = await collectSkillFiles(repo, 'big', { maxFiles: 10, maxTotalBytes: 8000, maxSkillMdBytes: 2 * 1024 * 1024 })
    assert.equal(scan.truncated, true)
    assert.ok(scan.totalBytes > 8000)
    const exact = await collectSkillFiles(repo, 'big', { maxFiles: 3, maxTotalBytes: 1024 * 1024, maxSkillMdBytes: 2 * 1024 * 1024 })
    assert.equal(exact.truncated, false)
    assert.equal(exact.files.length, 3)
    const oneTooMany = await collectSkillFiles(repo, 'big', { maxFiles: 2, maxTotalBytes: 1024 * 1024, maxSkillMdBytes: 2 * 1024 * 1024 })
    assert.equal(oneTooMany.truncated, true)
    const limited = new GitHubInstaller({ tempParent: base, limits: { maxFiles: 10, maxTotalBytes: 8000, maxSkillMdBytes: 2 * 1024 * 1024 } })
    assert.equal(limited.limits.maxFiles, 10)
  } finally {
    await fsp.rm(base, { recursive: true, force: true }).catch(() => {})
  }
})
