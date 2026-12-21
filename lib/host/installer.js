/**
 * GitHub Skill installation — link parsing, shallow checkout and safe copying.
 *
 * Only github.com and raw.githubusercontent.com links are accepted. The actual
 * transport is the local Git CLI, cloned into an owned temporary directory and
 * removed in a finally block. Nothing from a repository is executed. Copies
 * skip symlinks, `.git` and `node_modules`; destination directories are
 * created with mkdir (not recursively over an existing folder) and any failure
 * rolls the whole batch back.
 */
import { promises as fsp } from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { parseDocumentMeta } from './core.js'

const execFileAsync = promisify(execFile)
const posix = path.posix
const MAX_PREVIEW_CHARS = 12_000
const MAX_FILE_PREVIEW = 60

export const INSTALL_LIMITS = Object.freeze({
  maxCandidates: 80,
  maxFiles: 1800,
  maxTotalBytes: 25 * 1024 * 1024,
  maxSkillMdBytes: 2 * 1024 * 1024,
  gitTimeoutMs: 90_000,
  refsTimeoutMs: 30_000,
})

export class InstallerError extends Error {
  constructor(code, message, status = 400) {
    super(message)
    this.name = 'InstallerError'
    this.code = code
    this.status = status
  }
}

function invalidUrl(message) {
  return new InstallerError('invalid-github-url', message, 400)
}

function decodeParts(pathname) {
  const raw = String(pathname || '').split('/').filter(Boolean)
  const parts = []
  for (const piece of raw) {
    let value
    try {
      value = decodeURIComponent(piece)
    } catch {
      throw invalidUrl('GitHub 链接里含有无效的编码字符。')
    }
    if (!value || value === '.' || value === '..' || value.includes('/') || value.includes('\\') || value.includes('\0')) {
      throw invalidUrl('GitHub 链接里含有不安全的路径片段。')
    }
    parts.push(value)
  }
  return parts
}

function validOwner(value) {
  return /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(value)
}

function normalizeRepoName(value) {
  const repo = String(value || '').replace(/\.git$/i, '')
  if (!repo || repo === '.' || repo === '..' || !/^[A-Za-z0-9_.-]+$/.test(repo)) {
    throw invalidUrl('GitHub 仓库名无效。')
  }
  return repo
}

/**
 * Parse a copied GitHub link without touching the network. The semantic
 * reference (branch/tag/commit) is resolved later against the remote refs.
 */
export function parseGitHubLink(rawInput) {
  const input = String(rawInput || '').trim()
  if (!input) throw invalidUrl('请粘贴 GitHub 链接。')
  let url
  try {
    url = new URL(input)
  } catch {
    throw invalidUrl('这不是有效的链接。请粘贴完整的 GitHub 链接（https://github.com/…）。')
  }
  if (url.protocol !== 'https:') {
    throw invalidUrl('只支持 https:// 开头的 GitHub 链接。')
  }
  if (url.username || url.password) {
    throw invalidUrl('请不要把账号密码写进链接；私有仓库请使用本机 Git 凭据。')
  }
  let host = url.hostname.toLowerCase()
  if (host === 'www.github.com') host = 'github.com'
  const parts = decodeParts(url.pathname)

  if (host === 'raw.githubusercontent.com') {
    if (parts.length < 4) throw invalidUrl('raw.githubusercontent.com 链接需要指向具体的 SKILL.md 文件。')
    const owner = parts[0]
    if (!validOwner(owner)) throw invalidUrl('GitHub 用户名无效。')
    const repo = normalizeRepoName(parts[1])
    return {
      hostType: 'raw',
      owner,
      repo,
      mode: 'raw',
      remainder: parts.slice(2),
      canonicalUrl: `https://github.com/${owner}/${repo}`,
    }
  }

  if (host !== 'github.com') {
    throw invalidUrl('只支持 github.com 或 raw.githubusercontent.com 的链接。')
  }
  if (parts.length < 2) throw invalidUrl('GitHub 链接需要包含用户名和仓库名。')
  const owner = parts[0]
  if (!validOwner(owner)) throw invalidUrl('GitHub 用户名无效。')
  const repo = normalizeRepoName(parts[1])
  if (parts.length === 2) {
    return { hostType: 'github', owner, repo, mode: 'repo', remainder: [], canonicalUrl: `https://github.com/${owner}/${repo}` }
  }
  const kind = parts[2]
  if (kind !== 'tree' && kind !== 'blob') {
    throw invalidUrl('请粘贴仓库首页、Skill 文件夹（tree）或 SKILL.md 文件（blob）的链接。')
  }
  const remainder = parts.slice(3)
  if (remainder.length === 0) throw invalidUrl('链接缺少分支和路径。')
  return {
    hostType: 'github',
    owner,
    repo,
    mode: kind === 'tree' ? 'tree' : 'blob',
    remainder,
    canonicalUrl: `https://github.com/${owner}/${repo}`,
  }
}

export function resolveGitHubRef(parsed, remote) {
  if (parsed.mode === 'repo') {
    if (!remote.defaultBranch) throw new InstallerError('unknown-ref', '这个仓库没有可用的默认分支。', 400)
    return { mode: 'tree', ref: remote.defaultBranch, refKind: 'branch', path: '', commit: null }
  }
  const remainder = parsed.remainder
  if (remainder.length === 0) throw invalidUrl('链接缺少分支和路径。')
  const refs = new Map()
  for (const ref of remote.refs) {
    if (!refs.has(ref.name) || ref.type === 'branch') refs.set(ref.name, ref.type)
  }
  const names = [...refs.keys()].sort((a, b) => {
    const depthDiff = b.split('/').length - a.split('/').length
    return depthDiff !== 0 ? depthDiff : b.length - a.length
  })
  for (const name of names) {
    const parts = name.split('/')
    if (parts.length > remainder.length) continue
    if (parts.every((part, index) => remainder[index] === part)) {
      return {
        mode: parsed.mode,
        ref: name,
        refKind: refs.get(name),
        path: remainder.slice(parts.length).join('/'),
        commit: null,
      }
    }
  }
  if (/^[0-9a-f]{40}$/i.test(remainder[0])) {
    return { mode: parsed.mode, ref: null, refKind: 'commit', path: remainder.slice(1).join('/'), commit: remainder[0].toLowerCase() }
  }
  throw new InstallerError(
    'unknown-ref',
    '找不到链接中的分支或标签（' + remainder[0] + '）。请确认链接可访问，或直接粘贴仓库首页链接。',
    400,
  )
}

function shortGitError(error) {
  const text = String(error?.stderr || error?.message || error || '')
    // eslint-disable-next-line no-control-regex
    .replace(/\u001b\[[0-9;]*m/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return text.slice(0, 300)
}

export function findManifestPaths(files, resolved) {
  const scope = String(resolved.path || '').replace(/^\/+|\/+$/g, '')
  const fileScoped = resolved.mode === 'blob' || resolved.mode === 'raw'
  if (fileScoped) {
    if (!scope) throw new InstallerError('not-a-skill', '链接需要指向 SKILL.md 文件或包含它的文件夹。', 400)
    if (!files.includes(scope)) throw new InstallerError('path-not-found', '链接中的文件在这个仓库版本里不存在。', 404)
    if (posix.basename(scope) !== 'SKILL.md') {
      throw new InstallerError('not-a-skill', '链接需要指向 SKILL.md 文件或包含它的文件夹。', 400)
    }
    return [scope]
  }
  if (scope) {
    const directoryExists = files.some(file => file.startsWith(scope + '/'))
    const fileExists = files.includes(scope)
    if (!directoryExists && !fileExists) {
      throw new InstallerError('path-not-found', '链接中的路径在这个仓库版本里不存在。', 404)
    }
    if (fileExists) {
      if (posix.basename(scope) !== 'SKILL.md') {
        throw new InstallerError('not-a-skill', '链接指向的不是 Skill。请指向仓库、包含 SKILL.md 的文件夹，或 SKILL.md 本身。', 400)
      }
      return [scope]
    }
  }
  const direct = scope ? scope + '/SKILL.md' : 'SKILL.md'
  if (files.includes(direct)) return [direct]
  const prefix = scope ? scope + '/' : ''
  const manifests = files
    .filter(file => file.startsWith(prefix) && posix.basename(file) === 'SKILL.md')
    .sort((a, b) => a.localeCompare(b))
  if (manifests.length === 0) {
    throw new InstallerError('no-skill', '在链接指向的位置没有找到 SKILL.md。', 404)
  }
  return manifests
}

/**
 * Walk one candidate directory in a checkout. Only regular files/directories
 * are included: symlinks, `.git` and installed dependency trees are skipped.
 * Limits are enforced while walking so a huge repository cannot allocate an
 * unbounded preview or copy plan.
 */
export async function collectSkillFiles(repoDir, candidateDir, limits = INSTALL_LIMITS) {
  const rootDir = candidateDir === '.' ? repoDir : path.join(repoDir, ...candidateDir.split('/'))
  const files = []
  const directories = []
  let totalBytes = 0
  let symlinksSkipped = 0
  let truncated = false
  let stop = false
  const walk = async (absDir, relDir) => {
    if (stop) return
    let entries
    try {
      entries = await fsp.readdir(absDir, { withFileTypes: true })
    } catch {
      return
    }
    entries.sort((a, b) => a.name.localeCompare(b.name))
    for (const entry of entries) {
      if (stop) return
      if (entry.name === '.git' || entry.name === 'node_modules') continue
      const abs = path.join(absDir, entry.name)
      const rel = relDir ? relDir + '/' + entry.name : entry.name
      let info
      try {
        info = await fsp.lstat(abs)
      } catch {
        continue
      }
      if (info.isSymbolicLink()) {
        symlinksSkipped += 1
        continue
      }
      if (info.isDirectory()) {
        directories.push(rel)
        await walk(abs, rel)
      } else if (info.isFile()) {
        files.push({ rel, abs, size: info.size, mode: info.mode })
        totalBytes += info.size
        if (files.length > limits.maxFiles || totalBytes > limits.maxTotalBytes) {
          truncated = true
          stop = true
          return
        }
      }
    }
  }
  await walk(rootDir, '')
  return { files, directories, totalBytes, symlinksSkipped, truncated }
}

async function copyFilePlan(files, directories, destinationDir) {
  for (const relDir of directories) {
    const outDir = path.join(destinationDir, ...relDir.split('/'))
    await fsp.mkdir(outDir, { recursive: true })
  }
  for (const file of files) {
    const out = path.join(destinationDir, ...file.rel.split('/'))
    await fsp.mkdir(path.dirname(out), { recursive: true })
    await fsp.copyFile(file.abs, out)
    if (process.platform !== 'win32') await fsp.chmod(out, file.mode & 0o777).catch(() => {})
  }
}

export class GitHubInstaller {
  constructor(options = {}) {
    this.cloneUrlFor = options.cloneUrlFor || ((owner, repo) => `https://github.com/${owner}/${repo}.git`)
    this.gitBinary = options.gitBinary || 'git'
    this.tempParent = options.tempParent || os.tmpdir()
    this.limits = { ...INSTALL_LIMITS, ...(options.limits || {}) }
  }

  async _git(args, options = {}) {
    const { cwd, timeout = this.limits.gitTimeoutMs, maxBuffer = 16 * 1024 * 1024, signal } = options
    try {
      const { stdout } = await execFileAsync(this.gitBinary, args, {
        cwd,
        timeout,
        signal,
        windowsHide: true,
        maxBuffer,
        env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
      })
      return String(stdout || '')
    } catch (error) {
      const wrapped = new Error(shortGitError(error) || 'git failed')
      wrapped.gitStderr = error?.stderr
      const aborted = Boolean(signal?.aborted || error?.name === 'AbortError' || error?.code === 'ABORT_ERR')
      wrapped.name = aborted ? 'AbortError' : 'GitError'
      wrapped.aborted = aborted
      wrapped.timedOut = !aborted && Boolean(error?.killed || /timed out|ETIMEDOUT/i.test(String(error?.message || '')))
      wrapped.original = error
      throw wrapped
    }
  }

  async listRemoteRefs(repoUrl, signal) {
    let output
    try {
      output = await this._git(
        ['ls-remote', '--symref', repoUrl, 'HEAD', 'refs/heads/*', 'refs/tags/*'],
        { timeout: this.limits.refsTimeoutMs, signal },
      )
    } catch (error) {
      if (error.name === 'AbortError' || error.aborted || signal?.aborted) {
        throw new InstallerError('cancelled', '操作已取消。', 499)
      }
      throw new InstallerError(
        'repo-unreachable',
        '无法访问这个 GitHub 仓库。请检查链接、网络，以及私有仓库的 Git 凭据后重试。' + (error.timedOut ? '（连接超时）' : ''),
        502,
      )
    }
    let defaultBranch = null
    const refs = []
    const seen = new Set()
    for (const rawLine of output.split(/\r?\n/)) {
      if (!rawLine) continue
      const symref = rawLine.match(/^ref:\s+refs\/heads\/(.+?)\tHEAD$/)
      if (symref) {
        defaultBranch = symref[1]
        continue
      }
      const [sha, refName] = rawLine.split('\t')
      if (!sha || !refName || refName === 'HEAD') continue
      if (refName.endsWith('^{}')) continue
      let type = ''
      let name = ''
      if (refName.startsWith('refs/heads/')) {
        type = 'branch'
        name = refName.slice('refs/heads/'.length)
      } else if (refName.startsWith('refs/tags/')) {
        type = 'tag'
        name = refName.slice('refs/tags/'.length)
      } else continue
      if (!name || seen.has(type + ':' + name)) continue
      seen.add(type + ':' + name)
      refs.push({ name, type, sha })
    }
    if (!defaultBranch && refs.length === 0) {
      throw new InstallerError('empty-repo', '这个仓库还没有可安装的提交。', 400)
    }
    return { defaultBranch, refs }
  }

  async _clone(repoUrl, resolved, signal) {
    const tempRoot = await fsp.mkdtemp(path.join(this.tempParent, 'dsh-skill-atlas-install-'))
    const repoDir = path.join(tempRoot, 'repo')
    try {
      if (resolved.commit) {
        await fsp.mkdir(repoDir)
        await this._git(['init', '-q'], { cwd: repoDir, signal })
        await this._git(['remote', 'add', 'origin', repoUrl], { cwd: repoDir, signal })
        await this._git(['fetch', '--depth', '1', '--no-tags', 'origin', resolved.commit], { cwd: repoDir, signal })
        await this._git(['checkout', '-q', 'FETCH_HEAD'], { cwd: repoDir, signal })
      } else {
        const args = ['clone', '--quiet', '--depth', '1', '--single-branch']
        if (resolved.ref) args.push('--branch', resolved.ref)
        args.push(repoUrl, repoDir)
        await this._git(args, { signal })
      }
      const commit = (await this._git(['rev-parse', 'HEAD'], { cwd: repoDir, signal })).trim()
      return { tempRoot, repoDir, commit }
    } catch (error) {
      await fsp.rm(tempRoot, { recursive: true, force: true }).catch(() => {})
      if (error.name === 'AbortError' || error.aborted || signal?.aborted) {
        throw new InstallerError('cancelled', '操作已取消。', 499)
      }
      const timedOut = Boolean(error.timedOut)
      throw new InstallerError(
        'clone-failed',
        timedOut
          ? '克隆 GitHub 仓库超时。仓库可能较大或网络较慢，请稍后重试。'
          : '克隆 GitHub 仓库失败：' + String(error.message || error).slice(0, 300),
        timedOut ? 504 : 502,
      )
    }
  }

  async _files(repoDir, signal) {
    const output = await this._git(['ls-tree', '-r', '-z', '--name-only', 'HEAD'], { cwd: repoDir, signal })
    return output.split('\0').filter(Boolean)
  }

  _source(parsed, resolved, commit) {
    return {
      repo: parsed.owner + '/' + parsed.repo,
      owner: parsed.owner,
      repoName: parsed.repo,
      ref: resolved.ref || null,
      refKind: resolved.refKind,
      commit,
      path: resolved.path || '',
      mode: resolved.mode,
      url: parsed.canonicalUrl,
    }
  }

  async _analyzeCandidate(repoDir, manifestPath, existingNames, parsed, existingInfo) {
    const dirName = posix.dirname(manifestPath)
    const dir = dirName === '.' ? '.' : dirName
    const fallbackName = dir === '.' ? parsed.repo : posix.basename(dir)
    const absManifest = path.join(repoDir, ...manifestPath.split('/'))
    const errors = []
    let meta = null
    let readFailed = false
    let raw = ''
    try {
      const stat = await fsp.stat(absManifest)
      if (stat.size > this.limits.maxSkillMdBytes) {
        errors.push('SKILL_TOO_LARGE')
      } else {
        raw = await fsp.readFile(absManifest, 'utf8')
        meta = parseDocumentMeta(raw, { fallbackName })
        errors.push(...(meta.errors || []))
      }
    } catch {
      readFailed = true
      errors.push('SKILL_READ_FAILED')
    }
    const scan = await collectSkillFiles(repoDir, dir, this.limits)
    if (scan.truncated) errors.push('TOO_LARGE')
    const valid = Boolean(meta && meta.validDsh && !readFailed && !errors.includes('SKILL_TOO_LARGE'))
    const name = (meta && meta.name) || fallbackName
    const info = existingInfo instanceof Map ? existingInfo.get(name) : null
    const conflictCopies = info && Array.isArray(info.copies) ? info.copies : []
    return {
      id: manifestPath,
      manifestPath,
      dir,
      name,
      description: (meta && meta.description) || '',
      whenToUse: (meta && meta.whenToUse) || '',
      version: (meta && meta.version) || '',
      valid,
      errors: [...new Set(errors)],
      fileCount: scan.files.length,
      totalBytes: scan.totalBytes,
      symlinksSkipped: scan.symlinksSkipped,
      files: scan.files.slice(0, MAX_FILE_PREVIEW).map(file => ({ path: file.rel, size: file.size })),
      fileListTruncated: scan.files.length > MAX_FILE_PREVIEW,
      skillMdPreview: raw.length > MAX_PREVIEW_CHARS ? raw.slice(0, MAX_PREVIEW_CHARS) : raw,
      skillMdTruncated: raw.length > MAX_PREVIEW_CHARS,
      tooLarge: scan.truncated,
      hasConflict: existingNames.has(name),
      conflictPaths: conflictCopies.map(copy => copy.path),
      conflictEditable: conflictCopies.some(copy => copy.editable === true),
      duplicateInSource: false,
      installable: false,
    }
  }

  _markDuplicatesAndInstallable(candidates) {
    const counts = new Map()
    for (const candidate of candidates) {
      if (!candidate.valid) continue
      counts.set(candidate.name, (counts.get(candidate.name) || 0) + 1)
    }
    for (const candidate of candidates) {
      if (candidate.valid && counts.get(candidate.name) > 1) {
        candidate.duplicateInSource = true
        candidate.errors.push('DUPLICATE_IN_SOURCE')
      }
      candidate.installable = Boolean(
        candidate.valid
        && !candidate.tooLarge
        && !candidate.hasConflict
        && !candidate.duplicateInSource,
      )
    }
    return candidates
  }

  async _prepare(url, signal) {
    const parsed = parseGitHubLink(url)
    const repoUrl = this.cloneUrlFor(parsed.owner, parsed.repo)
    const remote = await this.listRemoteRefs(repoUrl, signal)
    const resolved = resolveGitHubRef(parsed, remote)
    if (signal?.aborted) throw new InstallerError('cancelled', '操作已取消。', 499)
    const checkout = await this._clone(repoUrl, resolved, signal)
    return { parsed, repoUrl, remote, resolved, checkout }
  }

  async inspect(url, { existingNames = new Set(), existingInfo = new Map(), signal } = {}) {
    let checkout = null
    try {
      if (signal?.aborted) throw new InstallerError('cancelled', '操作已取消。', 499)
      const prepared = await this._prepare(url, signal)
      checkout = prepared.checkout
      const { parsed, resolved } = prepared
      const files = await this._files(checkout.repoDir, signal)
      const manifests = findManifestPaths(files, resolved)
      const selected = manifests.slice(0, this.limits.maxCandidates)
      const candidates = []
      for (const manifestPath of selected) {
        if (signal?.aborted) throw new InstallerError('cancelled', '操作已取消。', 499)
        candidates.push(await this._analyzeCandidate(checkout.repoDir, manifestPath, existingNames, parsed, existingInfo))
      }
      this._markDuplicatesAndInstallable(candidates)
      if (signal?.aborted) throw new InstallerError('cancelled', '操作已取消。', 499)
      return {
        source: this._source(parsed, resolved, checkout.commit),
        skills: candidates,
        totalFound: manifests.length,
        truncated: manifests.length > selected.length,
      }
    } catch (error) {
      if (signal?.aborted || error?.name === 'AbortError' || error?.aborted) {
        throw new InstallerError('cancelled', '操作已取消。', 499)
      }
      throw error
    } finally {
      if (checkout) await fsp.rm(checkout.tempRoot, { recursive: true, force: true }).catch(() => {})
    }
  }

  async install({ url, candidateIds, expectedCommit, existingNames = new Set(), destinationDir }) {
    if (!Array.isArray(candidateIds) || candidateIds.length === 0) {
      throw new InstallerError('no-selection', '请选择至少一个要安装的 Skill。', 400)
    }
    const wanted = [...new Set(candidateIds.map(String))]
    if (wanted.length > this.limits.maxCandidates) {
      throw new InstallerError('too-many', '一次最多安装 ' + this.limits.maxCandidates + ' 个 Skill，请分批安装。', 400)
    }
    if (typeof destinationDir !== 'string' || !destinationDir.trim()) {
      throw new InstallerError('bad-destination', '缺少安装目标目录。', 400)
    }
    const { parsed, resolved, checkout } = await this._prepare(url)
    try {
      if (!expectedCommit || checkout.commit !== String(expectedCommit)) {
        throw new InstallerError('repo-changed', 'GitHub 仓库内容已更新，请重新解析链接并确认后再安装。', 409)
      }
      const files = await this._files(checkout.repoDir)
      const manifests = findManifestPaths(files, resolved)
      const missingIds = wanted.filter(id => !manifests.includes(id))
      if (missingIds.length > 0) {
        throw new InstallerError('skill-missing', '预览中的 Skill 已不存在，请重新解析链接。', 409)
      }
      const candidates = []
      for (const manifestPath of wanted) {
        candidates.push(await this._analyzeCandidate(checkout.repoDir, manifestPath, existingNames, parsed))
      }
      this._markDuplicatesAndInstallable(candidates)
      const names = new Set()
      for (const candidate of candidates) {
        if (!candidate.valid || candidate.tooLarge) {
          throw new InstallerError('not-installable', '「' + candidate.name + '」未通过安装校验，请重新解析链接查看原因。', 400)
        }
        if (candidate.hasConflict) {
          throw new InstallerError('name-exists', '已存在同名 Skill「' + candidate.name + '」，请先删除后再安装。', 409)
        }
        if (candidate.duplicateInSource || names.has(candidate.name)) {
          throw new InstallerError('duplicate-name', '所选 Skills 中存在同名项「' + candidate.name + '」，无法同时安装。', 409)
        }
        names.add(candidate.name)
      }
      // Pre-flight: never touch the destination if any target already exists.
      await fsp.mkdir(destinationDir, { recursive: true })
      for (const candidate of candidates) {
        const target = path.join(destinationDir, candidate.name)
        try {
          await fsp.lstat(target)
          throw new InstallerError('name-exists', '安装位置已存在「' + candidate.name + '」文件夹，请先处理冲突。', 409)
        } catch (error) {
          if (error instanceof InstallerError) throw error
          if (!error || error.code !== 'ENOENT') throw error
        }
      }
      const installed = []
      let partial = null
      try {
        for (const candidate of candidates) {
          const target = path.join(destinationDir, candidate.name)
          await fsp.mkdir(target)
          partial = target
          const scan = await collectSkillFiles(checkout.repoDir, candidate.dir, this.limits)
          if (scan.truncated) {
            throw new InstallerError('too-large', '「' + candidate.name + '」超过安装大小限制。', 413)
          }
          await copyFilePlan(scan.files, scan.directories, target)
          installed.push({
            name: candidate.name,
            dir: target,
            path: path.join(target, 'SKILL.md'),
            description: candidate.description,
            version: candidate.version,
            fileCount: scan.files.length,
            totalBytes: scan.totalBytes,
            symlinksSkipped: scan.symlinksSkipped,
          })
          partial = null
        }
        return {
          source: this._source(parsed, resolved, checkout.commit),
          installed,
        }
      } catch (error) {
        if (partial) await fsp.rm(partial, { recursive: true, force: true }).catch(() => {})
        for (const item of installed) {
          await fsp.rm(item.dir, { recursive: true, force: true }).catch(() => {})
        }
        if (error instanceof InstallerError) throw error
        throw new InstallerError('install-failed', '安装失败，已回滚已复制的文件：' + String(error?.message || error).slice(0, 300), 500)
      }
    } finally {
      await fsp.rm(checkout.tempRoot, { recursive: true, force: true }).catch(() => {})
    }
  }
}
