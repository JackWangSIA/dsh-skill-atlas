/**
 * Skill Atlas — Host half.
 *
 * All browser operations use the Connection shared `/api` channel, so the
 * regular DSH authentication, loopback and Origin checks protect every route.
 * The Client never receives a filesystem primitive: it can only name a Skill
 * path that the Host has just re-discovered in a scanned root.
 */
import { ApiError, SkillAtlasService } from './host/service.js'

export const name = 'skill-atlas'
export const inject = ['connection']

const API_BASE = '/api/skill-atlas'
const MAX_REQUEST_BYTES = 6 * 1024 * 1024

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  })
}

function errorResponse(error) {
  if (error instanceof ApiError) {
    return jsonResponse(error.status, {
      ok: false,
      error: {
        code: error.code,
        message: error.message,
        ...(error.details && typeof error.details === 'object' ? { details: error.details } : {}),
      },
    })
  }
  const code = error && error.code
  const mapped = {
    ENOENT: [404, 'not-found', '文件或目录不存在。'],
    EACCES: [403, 'permission-denied', '没有读取或写入该位置的权限。'],
    EPERM: [403, 'permission-denied', '操作系统拒绝了该操作。'],
    EEXIST: [409, 'conflict', '目标已经存在。'],
    EISDIR: [400, 'is-directory', '目标不是普通文件。'],
  }[code]
  if (mapped) return jsonResponse(mapped[0], { ok: false, error: { code: mapped[1], message: mapped[2], detail: String(error?.message || '').slice(0, 400) } })
  return jsonResponse(500, {
    ok: false,
    error: { code: 'internal', message: (error && error.message ? String(error.message) : '服务器内部错误').slice(0, 800) },
  })
}

async function readJson(request) {
  const contentType = request.headers.get('content-type') || ''
  if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
    throw new ApiError('content-type', '请求需要 Content-Type: application/json。', 415)
  }
  const text = await request.text()
  if (text.length > MAX_REQUEST_BYTES) throw new ApiError('too-large', '请求体过大。', 413)
  if (text.trim() === '') return {}
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new ApiError('bad-json', '无效的 JSON 请求。', 400)
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new ApiError('bad-request', '请求体必须是一个 JSON 对象。', 400)
  }
  return parsed
}

function requirePath(value) {
  if (typeof value !== 'string' || value.trim() === '') throw new ApiError('bad-path', '缺少 Skill 文件路径。', 400)
  return value
}

function requireRevision(value) {
  if (typeof value !== 'string' || value.trim() === '') throw new ApiError('missing-revision', '缺少文件版本校验值，请刷新后重试。', 400)
  return value
}

export function apply(ctx) {
  const service = new SkillAtlasService(ctx)
  ctx.effect(() => {
    const pending = []
    const add = (method, suffix, handler) => {
      const registration = ctx.connection.fetch.register({
        path: API_BASE + suffix,
        methods: [method],
        requestBody: 'buffered',
        fetch: async request => {
          try {
            return await handler(request)
          } catch (error) {
            if (request.signal?.aborted || (error && (error.name === 'AbortError' || error.code === 'ABORT_ERR'))) {
              return errorResponse(new ApiError('aborted', '操作已取消。', 499))
            }
            return errorResponse(error)
          }
        },
      })
      pending.push(registration)
    }

    add('GET', '/catalog', async request => {
      const url = new URL(request.url)
      const online = url.searchParams.get('online') !== '0'
      return jsonResponse(200, await service.catalog({ online, signal: request.signal }))
    })

    add('GET', '/skill', async request => {
      const url = new URL(request.url)
      return jsonResponse(200, { ok: true, skill: await service.detail(url.searchParams.get('path') || '') })
    })

    add('POST', '/save-meta', async request => {
      const body = await readJson(request)
      return jsonResponse(200, await service.saveMeta({
        path: requirePath(body.path),
        revision: requireRevision(body.revision),
        updates: body.updates,
      }))
    })

    add('POST', '/save-section', async request => {
      const body = await readJson(request)
      return jsonResponse(200, await service.saveSection({
        path: requirePath(body.path),
        revision: requireRevision(body.revision),
        sectionId: body.sectionId,
        title: body.title,
        text: body.text,
      }))
    })

    add('POST', '/save-document', async request => {
      const body = await readJson(request)
      return jsonResponse(200, await service.saveDocument({
        path: requirePath(body.path),
        revision: requireRevision(body.revision),
        content: body.content,
      }))
    })

    add('POST', '/append-section', async request => {
      const body = await readJson(request)
      return jsonResponse(200, await service.appendSection({
        path: requirePath(body.path),
        revision: requireRevision(body.revision),
        title: body.title,
        text: body.text,
      }))
    })

    add('POST', '/apply-proposal', async request => {
      const body = await readJson(request)
      return jsonResponse(200, await service.applyProposal({
        path: requirePath(body.path),
        revision: requireRevision(body.revision),
        proposal: body.proposal,
      }))
    })

    add('POST', '/chat', async request => {
      const body = await readJson(request)
      return jsonResponse(200, await service.chat({
        path: requirePath(body.path),
        messages: body.messages,
        text: body.text,
        focus: body.focus,
        signal: request.signal,
      }))
    })

    add('POST', '/create', async request => {
      const body = await readJson(request)
      return jsonResponse(200, await service.create({
        name: body.name,
        description: body.description,
        whenToUse: body.whenToUse,
        version: body.version,
        body: body.body,
        rootKey: body.rootKey,
      }))
    })

    add('POST', '/delete', async request => {
      const body = await readJson(request)
      return jsonResponse(200, await service.delete({
        name: body.name,
        confirmName: body.confirmName,
        paths: body.paths,
      }))
    })

    add('POST', '/install-inspect', async request => {
      const body = await readJson(request)
      return jsonResponse(200, await service.inspectGitHubInstall(body.url, {
        requestId: body.requestId,
        signal: request.signal,
      }))
    })

    add('POST', '/install-cancel', async request => {
      const body = await readJson(request)
      return jsonResponse(200, service.cancelGitHubInstall(body.requestId))
    })

    add('POST', '/install', async request => {
      const body = await readJson(request)
      return jsonResponse(200, await service.installFromGitHub({
        url: body.url,
        candidateIds: body.candidateIds,
        expectedCommit: body.expectedCommit,
        rootKey: body.rootKey,
      }))
    })

    return async () => {
      await Promise.allSettled(pending.map(async registration => {
        const disposer = await registration
        if (typeof disposer === 'function') await disposer()
      }))
    }
  }, 'skill-atlas: host routes')

  console.log('[skill-atlas] host ready')
}

export { SkillAtlasService } from './host/service.js'
export * as core from './host/core.js'
