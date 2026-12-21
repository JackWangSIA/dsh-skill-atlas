import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon, AtlasIcon } from './icons.jsx'

const API_BASE = '/api/skill-atlas'
const CHAT_KEY_PREFIX = 'skill-atlas:chat:v1:'
const CHAT_DRAFT_PREFIX = 'skill-atlas:chat-draft:v1:'
const CHAT_KEEP = 40
const SECTION_TONES = ['warn', 'brand', 'success', 'idle']

async function apiRequest(method, suffix, body, signal) {
  const init = {
    method,
    cache: 'no-store',
    credentials: 'same-origin',
    signal,
    headers: {},
  }
  if (body !== undefined) {
    init.headers['content-type'] = 'application/json'
    init.body = JSON.stringify(body)
  }
  let response
  try {
    response = await fetch(API_BASE + suffix, init)
  } catch (error) {
    if (error && error.name === 'AbortError') throw error
    const wrapped = new Error('无法连接 Skill Atlas 服务：' + (error?.message || 'network error'))
    wrapped.code = 'network'
    throw wrapped
  }
  let data = null
  try {
    data = await response.json()
  } catch {}
  if (!response.ok || !data || data.ok === false) {
    const error = new Error(data?.error?.message || ('请求失败（HTTP ' + response.status + '）'))
    error.code = data?.error?.code || 'http-error'
    error.status = response.status
    error.details = data?.error?.details
    throw error
  }
  return data
}

function normalizeKey(value) {
  return String(value || '').replace(/\\/g, '/').replace(/\/+$/g, '').toLowerCase()
}

function pathBase(value) {
  const parts = String(value || '').split(/[\\/]/).filter(Boolean)
  return parts[parts.length - 1] || String(value || '')
}

function newId(prefix = 'm') {
  return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8)
}

function chatStorageKey(name) {
  return CHAT_KEY_PREFIX + name
}

function loadChat(name) {
  try {
    const raw = window.localStorage.getItem(chatStorageKey(name))
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(item => item && (item.role === 'user' || item.role === 'assistant') && typeof item.text === 'string')
      .slice(-CHAT_KEEP)
      .map(item => ({
        id: typeof item.id === 'string' ? item.id : newId(),
        role: item.role,
        text: item.text,
        raw: typeof item.raw === 'string' ? item.raw : undefined,
        proposal: item.proposal && typeof item.proposal === 'object' ? item.proposal : null,
        baseRevision: typeof item.baseRevision === 'string' ? item.baseRevision : '',
        warning: typeof item.warning === 'string' ? item.warning : '',
        applied: item.applied === true,
        dismissed: item.dismissed === true,
        applyError: typeof item.applyError === 'string' ? item.applyError : '',
        provider: typeof item.provider === 'string' ? item.provider : '',
        model: typeof item.model === 'string' ? item.model : '',
        at: Number(item.at) || 0,
      }))
  } catch {
    return []
  }
}

function saveChat(name, messages) {
  try {
    const compact = messages.slice(-CHAT_KEEP).map(message => ({
      id: message.id,
      role: message.role,
      text: message.text,
      raw: message.raw,
      proposal: message.proposal || null,
      baseRevision: message.baseRevision || '',
      warning: message.warning || '',
      applied: message.applied === true,
      dismissed: message.dismissed === true,
      applyError: message.applyError || '',
      provider: message.provider || '',
      model: message.model || '',
      at: message.at || 0,
    }))
    window.localStorage.setItem(chatStorageKey(name), JSON.stringify(compact))
  } catch {}
}

function forgetChat(name) {
  try {
    window.localStorage.removeItem(chatStorageKey(name))
  } catch {}
}

function loadDraft(name) {
  try {
    return window.localStorage.getItem(CHAT_DRAFT_PREFIX + name) || ''
  } catch {
    return ''
  }
}

function saveDraft(name, text) {
  try {
    if (text) window.localStorage.setItem(CHAT_DRAFT_PREFIX + name, text)
    else window.localStorage.removeItem(CHAT_DRAFT_PREFIX + name)
  } catch {}
}

function childCount(node) {
  if (!node || !Array.isArray(node.children)) return 0
  return node.children.reduce((total, child) => total + 1 + childCount(child), 0)
}

function findSection(nodes, id) {
  for (const node of nodes || []) {
    if (node.id === id) return node
    const nested = findSection(node.children, id)
    if (nested) return nested
  }
  return null
}

function nodeContainsId(node, id) {
  if (!node) return false
  if (node.id === id) return true
  return (node.children || []).some(child => nodeContainsId(child, id))
}

function toneForSection(tree, sectionId) {
  const index = (tree || []).findIndex(node => nodeContainsId(node, sectionId))
  return index >= 0 ? SECTION_TONES[index % SECTION_TONES.length] : 'brand'
}

function rootLabel(t, key) {
  return t('root.' + (key || 'custom'))
}

function gitStatusOf(git) {
  return (git && git.status) || 'unknown'
}

function gitLabel(t, git) {
  const status = gitStatusOf(git)
  return t('git.status.' + status) === 'git.status.' + status ? t('git.status.unknown') : t('git.status.' + status)
}

function gitShortLabel(t, git) {
  const status = gitStatusOf(git)
  return t('git.short.' + status) === 'git.short.' + status ? t('git.short.unknown') : t('git.short.' + status)
}

function gitDetailText(t, git) {
  const status = gitStatusOf(git)
  return t('git.detail.' + status, git || {})
}

function gitTone(git) {
  const status = gitStatusOf(git)
  if (status === 'synced') return 'success'
  if (status === 'diverged') return 'danger'
  if (['dirty', 'ahead', 'behind', 'out-of-sync', 'unreachable', 'unverified', 'no-upstream', 'detached'].includes(status)) return 'warn'
  return 'muted'
}

function gitMiniClass(git) {
  const tone = gitTone(git)
  if (tone === 'success') return 'is-on'
  if (tone === 'danger') return 'is-danger'
  if (tone === 'warn') return 'is-warn'
  return 'is-off'
}

function gitIcon(git) {
  const status = gitStatusOf(git)
  if (status === 'synced') return 'cloudCheck'
  if (status === 'builtin') return 'shield'
  if (['not-git', 'no-remote', 'not-github'].includes(status)) return 'branch'
  return 'cloud'
}

function gitMetaText(t, git) {
  if (git && git.repo && git.branch) return t('git.branchMeta', { repo: git.repo, branch: git.branch })
  return t('git.detail.' + gitStatusOf(git), git || {})
}

function buildBranches(detail, t) {
  const branches = []
  const meta = detail.meta || {}
  if (meta.description) {
    branches.push({
      id: 'meta:description', kind: 'meta', label: t('graph.nodeLabel.description'),
      kindLabel: t('graph.nodeKind.description'), text: meta.description, icon: 'sparkles', tone: 'brand',
    })
  }
  if (meta.whenToUse) {
    branches.push({
      id: 'meta:whenToUse', kind: 'meta', label: t('graph.nodeLabel.whenToUse'),
      kindLabel: t('graph.nodeKind.whenToUse'), text: meta.whenToUse, icon: 'target', tone: 'success',
    })
  }
  ;(detail.tree || []).forEach((node, index) => {
    branches.push({
      id: 'sec:' + node.id, kind: 'section', label: node.pseudo ? t('graph.nodeLabel.body') : node.title,
      kindLabel: t('graph.nodeKind.section'), text: node.text, icon: 'book',
      tone: SECTION_TONES[index % SECTION_TONES.length], node,
    })
  })
  if (detail.resources && detail.resources.fileCount > 0) {
    branches.push({
      id: 'meta:resources', kind: 'resources', label: t('graph.nodeLabel.resources'),
      kindLabel: t('graph.nodeKind.resources'), text: t('graph.resourcesSummary', { files: detail.resources.fileCount }),
      icon: 'folder', tone: 'idle', chips: (detail.resources.top || []).map(item => item.name + (item.kind === 'dir' ? '/' : '')),
    })
  }
  return branches
}

function estimateBranchHeight(branch) {
  const text = String(branch.text || '')
  const lines = Math.max(1, Math.min(4, Math.ceil(text.length / 38)))
  return 62 + lines * 18 + childCount(branch.node) * 26
}

function buildEditor(detail, nodeId, t) {
  if (!detail || !nodeId) return null
  if (nodeId === 'root') {
    const draft = {
      description: detail.meta?.description || '',
      whenToUse: detail.meta?.whenToUse || '',
      version: detail.meta?.version || '',
    }
    return {
      nodeId, kind: 'root', tone: 'brand', readonly: detail.editable !== true, fmBroken: detail.fmOk === false,
      draft, original: { ...draft }, dirty: false, conflict: '', fieldError: null,
    }
  }
  if (nodeId === 'meta:resources') {
    return {
      nodeId, kind: 'resources', tone: 'idle', readonly: true, fmBroken: false,
      draft: {}, original: {}, dirty: false, conflict: '', fieldError: null,
    }
  }
  if (nodeId.startsWith('meta:')) {
    const field = nodeId.slice(5)
    if (!['description', 'whenToUse', 'version'].includes(field)) return null
    const value = detail.meta?.[field] || ''
    return {
      nodeId, kind: 'meta', field, tone: field === 'whenToUse' ? 'success' : field === 'version' ? 'idle' : 'brand',
      readonly: detail.editable !== true || detail.fmOk === false, fmBroken: detail.fmOk === false,
      draft: { text: value }, original: { text: value }, dirty: false, conflict: '', fieldError: null,
    }
  }
  if (nodeId.startsWith('sec:')) {
    const sectionId = nodeId.slice(4)
    const node = findSection(detail.tree, sectionId)
    if (!node) return null
    const draft = { title: node.title, text: node.text }
    return {
      nodeId, kind: 'section', sectionId, pseudo: node.pseudo === true, tone: toneForSection(detail.tree, sectionId),
      readonly: detail.editable !== true, fmBroken: false, draft, original: { ...draft }, dirty: false, conflict: '', fieldError: null,
    }
  }
  return null
}

function editorTitle(editor, t) {
  if (!editor) return ''
  if (editor.kind === 'root') return t('editor.overviewTitle')
  if (editor.kind === 'meta') {
    if (editor.field === 'description') return t('graph.nodeLabel.description')
    if (editor.field === 'whenToUse') return t('graph.nodeLabel.whenToUse')
    return t('status.version.label')
  }
  if (editor.kind === 'section') return editor.pseudo ? t('graph.nodeLabel.body') : (editor.draft.title || t('editor.bodyTitle'))
  if (editor.kind === 'resources') return t('graph.nodeLabel.resources')
  return ''
}

function focusDisplay(editor, t) {
  if (!editor) return ''
  if (editor.kind === 'root') return t('editor.overviewTitle')
  if (editor.kind === 'meta') return t('graph.nodeLabel.' + editor.field)
  if (editor.kind === 'section') return editor.pseudo ? t('graph.nodeLabel.body') : (editor.draft.title || t('graph.nodeLabel.body'))
  if (editor.kind === 'resources') return t('graph.nodeLabel.resources')
  return ''
}

function buildFocus(editor, t) {
  if (!editor) return null
  if (editor.kind === 'meta') {
    return { target: editor.field, title: t('graph.nodeLabel.' + editor.field), text: String(editor.draft.text || '') }
  }
  if (editor.kind === 'section') {
    return {
      target: 'section', sectionId: editor.sectionId,
      title: editor.pseudo ? t('graph.nodeLabel.body') : (editor.draft.title || t('graph.nodeLabel.body')),
      text: String(editor.draft.text || ''),
    }
  }
  return null
}

function ToastPortal({ toast }) {
  if (!toast) return null
  const icon = toast.tone === 'error' ? 'alert' : toast.tone === 'success' ? 'check' : 'info'
  return createPortal(
    <div className={'sa-toast is-' + (toast.tone || 'info')} role="status" aria-live="polite">
      <Icon name={icon} size={15} />
      <span>{toast.message}</span>
    </div>,
    document.body,
  )
}

export function SkillAtlasApp({ ctx, t }) {
  const [catalog, setCatalog] = useState(null)
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [selectedName, setSelectedName] = useState(null)
  const [detail, setDetail] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [selectedNodeId, setSelectedNodeId] = useState(null)
  const [editor, setEditor] = useState(null)
  const [saving, setSaving] = useState(false)
  const [modal, setModal] = useState(null)
  const [toast, setToast] = useState(null)
  const detailRequestId = useRef(0)

  const showToast = useCallback((message, tone = 'info') => {
    setToast({ message, tone, id: Date.now() + Math.random() })
  }, [])

  useEffect(() => {
    if (!toast) return undefined
    const timer = setTimeout(() => setToast(current => (current && current.id === toast.id ? null : current)), toast.tone === 'error' ? 6500 : 3600)
    return () => clearTimeout(timer)
  }, [toast])

  const skills = catalog?.skills || []
  const group = skills.find(item => item.name === selectedName) || null

  const filteredSkills = useMemo(() => {
    const tokens = String(query || '').toLowerCase().split(/\s+/).filter(Boolean)
    return skills.filter(skill => {
      if (filter === 'editable' && !skill.editable) return false
      if (filter === 'dsh' && !skill.dshUsable) return false
      if (filter === 'codex' && !skill.codexUsable) return false
      if (tokens.length === 0) return true
      const haystack = [
        skill.name,
        skill.description,
        skill.whenToUse,
        ...(skill.copies || []).map(copy => copy.path),
      ].join('\n').toLowerCase()
      return tokens.every(token => haystack.includes(token))
    })
  }, [skills, query, filter])

  async function fetchDetail(path, { resetEditor = true } = {}) {
    const requestId = ++detailRequestId.current
    setDetailLoading(true)
    setDetail(null)
    setDetailError('')
    if (resetEditor) {
      setSelectedNodeId(null)
      setEditor(null)
    }
    try {
      const data = await apiRequest('GET', '/skill?path=' + encodeURIComponent(path))
      if (requestId !== detailRequestId.current) return null
      setDetail(data.skill)
      return data.skill
    } catch (error) {
      if (requestId !== detailRequestId.current) return null
      setDetailError(error.message || t('app.loadError'))
      return null
    } finally {
      if (requestId === detailRequestId.current) setDetailLoading(false)
    }
  }

  async function loadInitial() {
    setCatalogLoading(true)
    setCatalogError('')
    try {
      const data = await apiRequest('GET', '/catalog?online=1')
      setCatalog(data)
      const first = data.skills.find(item => item.editable) || data.skills[0] || null
      if (first) {
        setSelectedName(first.name)
        await fetchDetail(first.primaryPath, { resetEditor: true })
      } else {
        setSelectedName(null)
        setDetail(null)
        setSelectedNodeId(null)
        setEditor(null)
      }
    } catch (error) {
      setCatalogError(error.message || t('app.loadError'))
    } finally {
      setCatalogLoading(false)
    }
  }

  useEffect(() => {
    void loadInitial()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function refreshCatalogSilently(online = false) {
    try {
      const data = await apiRequest('GET', '/catalog?online=' + (online ? '1' : '0'))
      setCatalog(data)
      return data
    } catch {
      return null
    }
  }

  async function refreshAll() {
    setRefreshing(true)
    try {
      const data = await apiRequest('GET', '/catalog?online=1')
      setCatalog(data)
      const next = data.skills.find(item => item.name === selectedName)
        || data.skills.find(item => item.editable)
        || data.skills[0]
        || null
      if (!next) {
        setSelectedName(null)
        setDetail(null)
        setDetailError('')
        setSelectedNodeId(null)
        setEditor(null)
      } else {
        setSelectedName(next.name)
        await fetchDetail(next.primaryPath, { resetEditor: true })
      }
      showToast(t('toast.refreshed'), 'success')
    } catch (error) {
      showToast(t('toast.refreshFailed', { message: error.message }), 'error')
    } finally {
      setRefreshing(false)
    }
  }

  function handleRefreshRequest() {
    if (editor?.dirty) {
      setModal({ type: 'guard', pending: { kind: 'refresh' } })
      return
    }
    void refreshAll()
  }

  async function adoptGroup(nextGroup) {
    setSelectedName(nextGroup.name)
    await fetchDetail(nextGroup.primaryPath, { resetEditor: true })
  }

  function selectGroup(nextGroup) {
    if (!nextGroup || nextGroup.name === selectedName) return
    if (editor?.dirty) {
      setModal({ type: 'guard', pending: { kind: 'switch-skill', name: nextGroup.name } })
      return
    }
    void adoptGroup(nextGroup)
  }

  function applyNode(nodeId) {
    if (!detail) return
    const nextEditor = buildEditor(detail, nodeId, t)
    if (!nextEditor) return
    setSelectedNodeId(nodeId)
    setEditor(nextEditor)
  }

  function selectNode(nodeId) {
    if (!detail) return
    if (editor?.nodeId === nodeId) return
    if (editor?.dirty) {
      setModal({ type: 'guard', pending: { kind: 'switch-node', nodeId } })
      return
    }
    applyNode(nodeId)
  }

  function collapseEditor() {
    setSelectedNodeId(null)
    setEditor(null)
  }

  function requestCollapseEditor() {
    if (editor?.dirty) {
      setModal({ type: 'guard', pending: { kind: 'close-editor' } })
      return
    }
    collapseEditor()
  }

  function updateDraft(key, value) {
    setEditor(previous => {
      if (!previous) return previous
      const draft = { ...previous.draft, [key]: value }
      return {
        ...previous,
        draft,
        dirty: JSON.stringify(draft) !== JSON.stringify(previous.original),
        conflict: '',
        fieldError: null,
      }
    })
  }

  function resetDraft() {
    setEditor(previous => {
      if (!previous) return previous
      return { ...previous, draft: { ...previous.original }, dirty: false, conflict: '', fieldError: null }
    })
  }

  async function reloadDetailDiscard() {
    if (!detail) return
    const path = detail.path
    setSelectedNodeId(null)
    setEditor(null)
    await fetchDetail(path, { resetEditor: true })
    showToast(t('toast.detailReloaded'), 'info')
  }

  async function saveEditor() {
    if (!editor || !detail || saving) return
    if (editor.readonly) {
      showToast(t('editor.readonlyToast'), 'warn')
      return
    }
    if (editor.kind === 'root') {
      if (!String(editor.draft.description || '').trim()) {
        setEditor(previous => ({ ...previous, fieldError: { field: 'description', message: t('editor.descriptionRequired') } }))
        showToast(t('editor.descriptionRequired'), 'warn')
        return
      }
    }
    if (editor.kind === 'meta' && editor.field === 'description' && !String(editor.draft.text || '').trim()) {
      setEditor(previous => ({ ...previous, fieldError: { field: 'text', message: t('editor.descriptionRequired') } }))
      showToast(t('editor.descriptionRequired'), 'warn')
      return
    }
    if (editor.kind === 'section' && !editor.pseudo && !String(editor.draft.title || '').trim()) {
      setEditor(previous => ({ ...previous, fieldError: { field: 'title', message: t('editor.titleRequired') } }))
      showToast(t('editor.titleRequired'), 'warn')
      return
    }
    setSaving(true)
    try {
      let data
      if (editor.kind === 'root') {
        data = await apiRequest('POST', '/save-meta', {
          path: detail.path,
          revision: detail.revision,
          updates: {
            description: editor.draft.description,
            whenToUse: editor.draft.whenToUse,
            version: editor.draft.version,
          },
        })
      } else if (editor.kind === 'meta') {
        data = await apiRequest('POST', '/save-meta', {
          path: detail.path,
          revision: detail.revision,
          updates: { [editor.field]: editor.draft.text },
        })
      } else if (editor.kind === 'section') {
        data = await apiRequest('POST', '/save-section', {
          path: detail.path,
          revision: detail.revision,
          sectionId: editor.sectionId,
          title: editor.pseudo ? undefined : editor.draft.title,
          text: editor.draft.text,
        })
      } else {
        return
      }
      const updated = data.skill
      const nextEditor = buildEditor(updated, editor.nodeId, t)
      setDetail(updated)
      setEditor(nextEditor)
      if (!nextEditor) setSelectedNodeId(null)
      showToast(t('editor.fieldSaved'), 'success')
      void refreshCatalogSilently(false)
    } catch (error) {
      if (error.code === 'conflict') {
        setEditor(previous => (previous ? { ...previous, conflict: t('editor.conflict') } : previous))
      } else if (error.code === 'section-missing') {
        setEditor(previous => (previous ? { ...previous, conflict: error.message } : previous))
      }
      showToast(error.message || t('editor.readonlyToast'), 'error')
    } finally {
      setSaving(false)
    }
  }

  function handleGuardDiscard() {
    const pending = modal && modal.type === 'guard' ? modal.pending : null
    setModal(null)
    if (!pending) return
    if (pending.kind === 'switch-skill') {
      const target = skills.find(item => item.name === pending.name)
      if (target) void adoptGroup(target)
    } else if (pending.kind === 'switch-node') {
      applyNode(pending.nodeId)
    } else if (pending.kind === 'refresh') {
      void refreshAll()
    } else if (pending.kind === 'close-editor') {
      collapseEditor()
    } else if (pending.kind === 'open-raw') {
      collapseEditor()
      setModal({ type: 'raw' })
    } else if (pending.kind === 'open-create') {
      collapseEditor()
      setModal({ type: 'create' })
    } else if (pending.kind === 'open-install') {
      collapseEditor()
      setModal({ type: 'install' })
    }
  }

  async function handleCreated(result) {
    setModal(null)
    setQuery('')
    setFilter('all')
    const data = await refreshCatalogSilently(false)
    const created = data?.skills.find(item => item.name === result.name) || null
    setSelectedName(result.name)
    setSelectedNodeId(null)
    setEditor(null)
    await fetchDetail(result.path || created?.primaryPath, { resetEditor: true })
    showToast(t('toast.created', { name: result.name }), 'success')
  }

  async function handleInstalled(result) {
    setModal(null)
    setQuery('')
    setFilter('all')
    const data = await refreshCatalogSilently(false)
    const first = result.installed?.[0]
    if (first) {
      setSelectedName(first.name)
      setSelectedNodeId(null)
      setEditor(null)
      await fetchDetail(first.path, { resetEditor: true })
    } else if (data) {
      const next = data.skills.find(item => item.editable) || data.skills[0] || null
      setSelectedName(next ? next.name : null)
      if (next) await fetchDetail(next.primaryPath, { resetEditor: true })
    }
    showToast(t('install.successToast', { count: result.installed?.length || 0 }), 'success')
  }

  async function handleDeleted(result) {
    forgetChat(result.name)
    setModal(null)
    const data = await refreshCatalogSilently(true)
    const failed = result.failed?.length || 0
    const partialMessage = () => t('delete.partial', {
      deleted: result.deleted?.length || 0,
      failed,
      message: result.failed?.[0]?.message || '',
    })
    if (!data) {
      if (failed > 0) showToast(partialMessage(), 'error')
      else showToast(t('delete.success', { name: result.name }), 'success')
      return
    }
    const remaining = data.skills.find(item => item.name === result.name)
    if (remaining) {
      const remainingReadonly = remaining.copies.filter(copy => !copy.editable).length
      if (failed > 0) {
        showToast(partialMessage(), 'error')
      } else if (remaining.copies.some(copy => copy.editable)) {
        showToast(t('delete.successUnchecked', { name: result.name }), 'info')
      } else {
        showToast(t('delete.successReadonly', { count: remainingReadonly }), 'info')
      }
      if (selectedName === result.name) {
        setSelectedName(remaining.name)
        await fetchDetail(remaining.primaryPath, { resetEditor: true })
      }
      return
    }
    if (failed > 0) showToast(partialMessage(), 'error')
    else showToast(t('delete.success', { name: result.name }), 'success')
    if (selectedName === result.name || !data.skills.some(item => item.name === selectedName)) {
      const next = data.skills.find(item => item.editable) || data.skills[0] || null
      if (next) {
        setSelectedName(next.name)
        await fetchDetail(next.primaryPath, { resetEditor: true })
      } else {
        setSelectedName(null)
        setDetail(null)
        setSelectedNodeId(null)
        setEditor(null)
      }
    }
  }

  function handleRawSaved(updated) {
    setModal(null)
    setDetail(updated)
    if (selectedNodeId) {
      const nextEditor = buildEditor(updated, selectedNodeId, t)
      setEditor(nextEditor)
      if (!nextEditor) setSelectedNodeId(null)
    }
    showToast(t('editor.fieldSaved'), 'success')
    void refreshCatalogSilently(false)
  }

  function handleAiApplied(updated) {
    setDetail(updated)
    if (selectedNodeId) {
      const nextEditor = buildEditor(updated, selectedNodeId, t)
      setEditor(nextEditor)
      if (!nextEditor) setSelectedNodeId(null)
    }
    void refreshCatalogSilently(false)
  }

  function requestOpenRaw() {
    if (!detail) return
    if (editor?.dirty) {
      setModal({ type: 'guard', pending: { kind: 'open-raw' } })
      return
    }
    setModal({ type: 'raw' })
  }

  function requestOpenCreate() {
    if (editor?.dirty) {
      setModal({ type: 'guard', pending: { kind: 'open-create' } })
      return
    }
    setModal({ type: 'create' })
  }

  function requestOpenInstall() {
    if (editor?.dirty) {
      setModal({ type: 'guard', pending: { kind: 'open-install' } })
      return
    }
    setModal({ type: 'install' })
  }

  const stats = catalog?.stats || { total: 0, editable: 0, dsh: 0, codex: 0, readonly: 0, synced: 0, issues: 0 }
  const workspaceCwd = catalog?.workspace?.cwd || ''
  const model = catalog?.model || null
  const mainState = !catalog && catalogLoading
    ? 'loading'
    : !catalog && catalogError
      ? 'catalog-error'
      : !group
        ? 'empty'
        : 'ready'

  return (
    <div className="sa-shell">
      <div className="sa-app">
        <Sidebar
          t={t}
          skills={skills}
          filteredSkills={filteredSkills}
          stats={stats}
          filter={filter}
          setFilter={setFilter}
          query={query}
          setQuery={setQuery}
          selectedName={selectedName}
          onSelect={selectGroup}
          onNew={requestOpenCreate}
          onInstall={requestOpenInstall}
          onRefresh={handleRefreshRequest}
          refreshing={refreshing || catalogLoading}
          workspaceCwd={workspaceCwd}
        />
        <main className="sa-main">
          {mainState === 'loading' && (
            <div className="sa-center-loading"><span className="sa-spinner" /><span>{t('app.loading')}</span></div>
          )}
          {mainState === 'catalog-error' && (
            <div className="sa-center-empty" role="alert">
              <div className="sa-center-empty-orb"><Icon name="alert" size={25} /></div>
              <h2>{t('app.loadError')}</h2>
              <p>{catalogError}</p>
              <button type="button" className="sa-btn sa-btn-primary" onClick={() => { void loadInitial() }}>{t('app.retry')}</button>
            </div>
          )}
          {mainState === 'empty' && (
            <div className="sa-center-empty">
              <div className="sa-center-empty-orb"><AtlasIcon size={28} active /></div>
              <h2>{t('app.emptyTitle')}</h2>
              <p>{t('app.emptyBody')}</p>
              <button type="button" className="sa-btn sa-btn-primary" onClick={requestOpenCreate}>
                <Icon name="plus" size={14} /> {t('app.emptyAction')}
              </button>
            </div>
          )}
          {mainState === 'ready' && group && (
            <>
              <SkillHeader
                t={t}
                group={group}
                detail={detail}
                onOpenRaw={requestOpenRaw}
                onOpenDelete={() => setModal({ type: 'delete', name: group.name })}
                onOpenLocations={() => setModal({ type: 'locations', name: group.name })}
                detailLoading={detailLoading}
              />
              <div className="sa-workspace">
                <section className="sa-center">
                  {(detailLoading || (detail && detail.name !== group.name)) && !detailError && (
                    <div className="sa-center-loading"><span className="sa-spinner" /><span>{t('app.navigating')}</span></div>
                  )}
                  {!detailLoading && detailError && (
                    <div className="sa-center-empty" role="alert">
                      <div className="sa-center-empty-orb"><Icon name="alert" size={24} /></div>
                      <h2>{t('app.loadError')}</h2>
                      <p>{detailError}</p>
                      <button type="button" className="sa-btn sa-btn-primary" onClick={() => { void fetchDetail(group.primaryPath, { resetEditor: true }) }}>{t('app.retry')}</button>
                    </div>
                  )}
                  {detail && !detailError && (
                    <>
                      <div className="sa-stage-head">
                        <h2 className="sa-stage-title"><Icon name="map" size={15} />{t('graph.title')}</h2>
                        <div className="sa-stage-hint"><Icon name="edit" size={12} />{t('graph.hint')}</div>
                      </div>
                      <PurposeGraph t={t} detail={detail} selectedNodeId={selectedNodeId} onSelect={selectNode} />
                      <EditorDock
                        t={t}
                        editor={editor}
                        detail={detail}
                        saving={saving}
                        onDraft={updateDraft}
                        onSave={() => { void saveEditor() }}
                        onReset={resetDraft}
                        onCollapse={requestCollapseEditor}
                        onReload={() => { void reloadDetailDiscard() }}
                        onOpenRaw={requestOpenRaw}
                      />
                    </>
                  )}
                </section>
                <aside className="sa-ai">
                  {detail && !detailError ? (
                    <AiPanel
                      key={detail.name + '|' + detail.path}
                      t={t}
                      detail={detail}
                      editor={editor}
                      model={model}
                      onApplied={handleAiApplied}
                      showToast={showToast}
                    />
                  ) : (
                    <div className="sa-center-loading"><span className="sa-spinner" /><span>{t('app.navigating')}</span></div>
                  )}
                </aside>
              </div>
            </>
          )}
        </main>
      </div>
      {modal && modal.type === 'guard' && (
        <GuardModal t={t} modal={modal} onCancel={() => setModal(null)} onDiscard={handleGuardDiscard} />
      )}
      {modal && modal.type === 'delete' && group && modal.name === group.name && (
        <DeleteModal
          key={group.name}
          t={t}
          name={group.name}
          group={group}
          onClose={() => setModal(null)}
          onDeleted={(result) => { void handleDeleted(result) }}
        />
      )}
      {modal && modal.type === 'create' && catalog && (
        <CreateModal
          t={t}
          catalog={catalog}
          onClose={() => setModal(null)}
          onCreated={(result) => { void handleCreated(result) }}
        />
      )}
      {modal && modal.type === 'install' && catalog && (
        <InstallModal
          t={t}
          catalog={catalog}
          onClose={() => setModal(null)}
          onInstalled={(result) => { void handleInstalled(result) }}
        />
      )}
      {modal && modal.type === 'raw' && detail && (
        <RawModal
          key={detail.path + '|' + detail.revision}
          t={t}
          detail={detail}
          onClose={() => setModal(null)}
          onSaved={handleRawSaved}
        />
      )}
      {modal && modal.type === 'locations' && group && (
        <LocationsModal t={t} group={group} onClose={() => setModal(null)} />
      )}
      <ToastPortal toast={toast} />
    </div>
  )
}

function Sidebar({
  t, skills, filteredSkills, stats, filter, setFilter, query, setQuery,
  selectedName, onSelect, onNew, onInstall, onRefresh, refreshing, workspaceCwd,
}) {
  const filters = [
    { key: 'all', label: t('side.filter.all'), count: stats.total },
    { key: 'editable', label: t('side.filter.editable'), count: stats.editable },
    { key: 'dsh', label: t('side.filter.dsh'), count: stats.dsh },
    { key: 'codex', label: t('side.filter.codex'), count: stats.codex },
  ]
  return (
    <aside className="sa-side">
      <div className="sa-side-top">
        <div className="sa-brand">
          <div className="sa-logo"><AtlasIcon size={22} active /></div>
          <div className="sa-brand-copy">
            <div className="sa-brand-title">{t('app.title')}</div>
            <div className="sa-brand-sub">{t('app.subtitle')}</div>
          </div>
          <button type="button" className="sa-iconbtn" onClick={onRefresh} disabled={refreshing} title={t('common.refresh')} aria-label={t('common.refresh')}>
            {refreshing ? <span className="sa-spinner" /> : <Icon name="refresh" size={16} />}
          </button>
        </div>
        <button type="button" className="sa-new-btn" onClick={onNew}>
          <Icon name="plus" size={15} /> {t('side.new')}
        </button>
        <button type="button" className="sa-install-btn" onClick={onInstall}>
          <Icon name="download" size={15} /> {t('side.install')}
        </button>
        <div className="sa-search">
          <Icon name="search" size={14} />
          <input
            type="search"
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder={t('side.searchPlaceholder')}
            aria-label={t('side.searchAria')}
            spellCheck="false"
          />
        </div>
        <div className="sa-filters" role="group" aria-label={t('side.filtersAria')}>
          {filters.map(item => (
            <button
              key={item.key}
              type="button"
              className={'sa-filter' + (filter === item.key ? ' is-active' : '')}
              aria-pressed={filter === item.key}
              onClick={() => setFilter(item.key)}
            >
              {item.label}<span className="sa-filter-count">{item.count}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="sa-list-heading">
        <strong>{t('side.heading')}</strong>
        <span>{filteredSkills.length} / {skills.length}</span>
      </div>
      <div className="sa-skill-list" role="listbox" aria-label={t('side.listAria')}>
        {filteredSkills.map(skill => (
          <SkillCard
            key={skill.name}
            t={t}
            skill={skill}
            selected={skill.name === selectedName}
            onSelect={() => onSelect(skill)}
          />
        ))}
        {filteredSkills.length === 0 && (
          <div className="sa-list-empty">
            <strong>{t('side.noResults')}</strong>
            {t('side.noResultsHint')}
          </div>
        )}
      </div>
      <div className="sa-side-foot">
        <Icon name="folder" size={13} />
        <span>{t('side.workspace')}</span>
        <span className="sa-foot-path" title={workspaceCwd || '.'}>{workspaceCwd ? pathBase(workspaceCwd) : '—'}</span>
      </div>
    </aside>
  )
}

function SkillCard({ t, skill, selected, onSelect }) {
  const description = skill.description || (skill.invalid ? t('card.invalid') : t('card.noDescription'))
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      className={'sa-skill-card' + (selected ? ' is-selected' : '')}
      onClick={onSelect}
      title={skill.name}
    >
      <span className="sa-card-row">
        <span className="sa-card-name">{skill.name}</span>
        {!skill.editable && (
          <span className="sa-card-lock" title={t('side.readonlyTip')}><Icon name="lock" size={11} /></span>
        )}
        {skill.version && <span className="sa-card-version">v{String(skill.version).replace(/^v/i, '')}</span>}
      </span>
      <span className={'sa-card-desc' + (skill.invalid ? ' is-invalid' : '')}>{description}</span>
      <span className="sa-card-meta">
        <CardMini
          t={t}
          on={skill.dshUsable}
          label={t('common.dsh')}
          title={t(skill.dshUsable ? 'card.dshOn' : 'card.dshOff')}
        />
        <CardMini
          t={t}
          on={skill.codexUsable}
          label={t('common.codex')}
          title={t(skill.codexUsable ? 'card.codexOn' : 'card.codexOff')}
        />
        <span
          className={'sa-mini ' + gitMiniClass(skill.git)}
          title={t('card.gitLabel') + ': ' + gitLabel(t, skill.git) + ' — ' + gitDetailText(t, skill.git)}
        >
          <Icon name={gitIcon(skill.git)} size={11} /> {gitShortLabel(t, skill.git)}
        </span>
      </span>
    </button>
  )
}

function CardMini({ on, label, title }) {
  return (
    <span className={'sa-mini ' + (on ? 'is-on' : 'is-off')} title={title}>
      <Icon name={on ? 'check' : 'x'} size={11} /> {label}
    </span>
  )
}

function SkillHeader({ t, group, detail, onOpenRaw, onOpenDelete, onOpenLocations, detailLoading }) {
  const meta = detail?.meta || {}
  const description = meta.description || group.description || ''
  const version = meta.version || group.version || ''
  const versionSource = meta.versionSource || group.versionSource || ''
  const dsh = group.dshUsable
  const codex = group.codexUsable
  const dshInvocation = group.dshInvocation || {}
  let dshSub
  if (dsh) {
    if (dshInvocation.modelInvocable === false && dshInvocation.userInvocable === false) dshSub = t('status.dsh.noDetail')
    else if (dshInvocation.modelInvocable === false) dshSub = t('status.dsh.userOnly')
    else if (dshInvocation.userInvocable === false) dshSub = t('status.dsh.modelOnly')
    else dshSub = t('status.dsh.both')
  } else if (group.copies.some(copy => copy.dshShadowed)) dshSub = t('status.dsh.shadowed')
  else if (group.invalid) dshSub = t('status.dsh.invalid')
  else dshSub = t('status.dsh.noDetail')
  const codexSub = codex ? t('status.codex.yesDetail') : t('status.codex.noDetail')
  const git = group.git || { status: 'unknown' }
  const versionSub = version
    ? (versionSource === 'metadata' ? t('status.version.metaSource') : t('status.version.source'))
    : t('status.version.hint')
  const invalid = detail && detail.meta && !detail.meta.validDsh && !detail.meta.validCodex
  const primaryRoot = rootLabel(t, group.primaryRootKey)
  return (
    <header className="sa-skill-head">
      <div className="sa-title-row">
        <div className="sa-avatar"><Icon name="map" size={22} /></div>
        <div className="sa-title-wrap">
          <div className="sa-title-kicker">
            <span className="sa-kicker-dot" />
            <span>{t('skill.kicker')}</span>
            <span>·</span>
            <span className="sa-root-label" title={group.primaryPath || ''}>{primaryRoot}</span>
            {!group.editable && (
              <span className="sa-tag"><Icon name="lock" size={10} /> {t('side.readonly')}</span>
            )}
            {detailLoading && <span className="sa-spinner" style={{ width: 11, height: 11 }} />}
          </div>
          <h1 className="sa-skill-name">{group.name}</h1>
          <p className="sa-skill-desc">{description || t('skill.noDescription')}</p>
        </div>
        <div className="sa-head-actions">
          <button type="button" className="sa-btn" onClick={onOpenLocations} title={t('locations.title')}>
            <Icon name="location" size={13} /> {t('skill.locations', { count: group.copies.length })}
          </button>
          <button type="button" className="sa-btn" onClick={onOpenRaw} disabled={!detail || detailLoading} title={t('raw.title')}>
            <Icon name="fileCode" size={13} /> {t('skill.raw')}
          </button>
          <button
            type="button"
            className="sa-btn sa-btn-danger"
            onClick={onOpenDelete}
            disabled={!group.editable}
            title={group.editable ? t('delete.title') : t('skill.deleteDisabled')}
          >
            <Icon name="trash" size={13} /> {t('skill.delete')}
          </button>
        </div>
      </div>
      {invalid && (
        <div className="sa-banner" role="status"><Icon name="alert" size={14} /><span>{t('skill.invalidBanner')}</span></div>
      )}
      <div className="sa-status-grid">
        <div className={'sa-stat ' + (dsh ? 'is-success' : '')} title={t('status.dsh.label') + ' · ' + dshSub}>
          <div className="sa-stat-head"><Icon name="shield" size={12} /> {t('status.dsh.label')}</div>
          <div className="sa-stat-value">
            <Icon name={dsh ? 'check' : 'x'} size={13} /> {t(dsh ? 'status.dsh.yes' : 'status.dsh.no')}
          </div>
          <div className="sa-stat-sub">{dshSub}</div>
        </div>
        <div className={'sa-stat ' + (codex ? 'is-success' : '')} title={t('status.codex.label') + ' · ' + codexSub}>
          <div className="sa-stat-head"><Icon name="codex" size={12} /> {t('status.codex.label')}</div>
          <div className="sa-stat-value">
            <Icon name={codex ? 'check' : 'x'} size={13} /> {t(codex ? 'status.codex.yes' : 'status.codex.no')}
          </div>
          <div className="sa-stat-sub">{codexSub}</div>
        </div>
        <div className={'sa-stat ' + (gitTone(git) === 'success' ? 'is-success' : gitTone(git) === 'warn' || gitTone(git) === 'danger' ? 'is-warn' : '')} title={gitLabel(t, git) + ' — ' + gitDetailText(t, git)}>
          <div className="sa-stat-head"><Icon name="branch" size={12} /> {t('status.git.label')}</div>
          <div className="sa-stat-value">
            <Icon name={gitIcon(git)} size={13} /> {gitLabel(t, git)}
          </div>
          <div className="sa-stat-sub">{gitMetaText(t, git)}</div>
        </div>
        <div className={'sa-stat ' + (version ? 'is-brandish' : '')} title={version ? versionSub : t('status.version.hint')}>
          <div className="sa-stat-head"><Icon name="tag" size={12} /> {t('status.version.label')}</div>
          <div className="sa-stat-value">
            <Icon name="tag" size={13} /> {version ? 'v' + String(version).replace(/^v/i, '') : t('status.version.unset')}
          </div>
          <div className="sa-stat-sub">{versionSub}</div>
        </div>
      </div>
    </header>
  )
}

function PurposeGraph({ t, detail, selectedNodeId, onSelect }) {
  const branches = buildBranches(detail, t)
  const [single, setSingle] = useState(false)
  const [edges, setEdges] = useState([])
  const [dims, setDims] = useState({ w: 0, h: 0 })
  const wrapRef = useRef(null)
  const graphRef = useRef(null)
  const rootRef = useRef(null)
  const branchRefs = useRef(new Map())
  const branchSignature = branches.map(branch => branch.id).join('|')
  const oneColumn = single || branches.length <= 2
  const selectedSectionId = selectedNodeId && selectedNodeId.startsWith('sec:') ? selectedNodeId.slice(4) : ''

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return undefined
    const measure = () => setSingle(el.clientWidth < 560)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useLayoutEffect(() => {
    const graph = graphRef.current
    const root = rootRef.current
    if (!graph || !root) return undefined
    let frame = 0
    const compute = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (!graphRef.current || !rootRef.current) return
        const graphRect = graph.getBoundingClientRect()
        const rootRect = root.getBoundingClientRect()
        const sx = rootRect.left + rootRect.width / 2 - graphRect.left
        const sy = rootRect.bottom - graphRect.top
        const next = []
        branches.forEach(branch => {
          const element = branchRefs.current.get(branch.id)
          if (!element) return
          const rect = element.getBoundingClientRect()
          const tx = rect.left + rect.width / 2 - graphRect.left
          const ty = rect.top - graphRect.top + 1
          const dy = Math.max(24, ty - sy)
          const c1y = sy + dy * 0.48
          const c2y = ty - dy * 0.48
          next.push({
            id: branch.id,
            tone: branch.tone,
            d: 'M ' + sx.toFixed(1) + ' ' + sy.toFixed(1)
              + ' C ' + sx.toFixed(1) + ' ' + c1y.toFixed(1) + ', '
              + tx.toFixed(1) + ' ' + c2y.toFixed(1) + ', '
              + tx.toFixed(1) + ' ' + ty.toFixed(1),
          })
        })
        setEdges(previous => (
          previous.length === next.length && previous.every((edge, index) => edge.d === next[index].d && edge.tone === next[index].tone)
            ? previous
            : next
        ))
        const w = graph.clientWidth
        const h = graph.scrollHeight
        setDims(previous => (previous.w === w && previous.h === h ? previous : { w, h }))
      })
    }
    compute()
    const observer = new ResizeObserver(compute)
    observer.observe(graph)
    observer.observe(root)
    branches.forEach(branch => {
      const element = branchRefs.current.get(branch.id)
      if (element) observer.observe(element)
    })
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchSignature, oneColumn, detail.revision, detail.name])

  const columns = [[], []]
  if (oneColumn) {
    columns[0] = branches
  } else {
    let leftWeight = 0
    let rightWeight = 0
    branches.forEach(branch => {
      const weight = estimateBranchHeight(branch)
      if (leftWeight <= rightWeight) {
        columns[0].push(branch)
        leftWeight += weight
      } else {
        columns[1].push(branch)
        rightWeight += weight
      }
    })
  }

  const renderChildren = (nodes, depth, tone) => (
    (nodes || []).map(node => (
      <React.Fragment key={node.id}>
        <button
          type="button"
          className={'sa-child-row' + (selectedNodeId === 'sec:' + node.id ? ' is-active' : '')}
          style={{ '--depth': depth }}
          onClick={() => onSelect('sec:' + node.id)}
          title={node.text || node.title}
          aria-pressed={selectedNodeId === 'sec:' + node.id}
        >
          <span className="sa-child-bullet" />
          <span className="sa-child-title">{node.title || t('graph.nodeLabel.body')}</span>
          {node.children && node.children.length > 0 && <span className="sa-child-count">{node.children.length}</span>}
        </button>
        {node.children && node.children.length > 0 && renderChildren(node.children, depth + 1, tone)}
      </React.Fragment>
    ))
  )

  const renderBranch = branch => {
    const active = selectedNodeId === branch.id
      || (branch.node && selectedSectionId && nodeContainsId(branch.node, selectedSectionId))
    let excerpt = branch.text || ''
    if (!excerpt && branch.node && branch.node.children && branch.node.children.length > 0) {
      excerpt = t('graph.childrenOnly', { count: branch.node.children.length })
    }
    if (!excerpt) excerpt = t('graph.emptyNode')
    return (
      <article
        key={branch.id}
        ref={element => {
          if (element) branchRefs.current.set(branch.id, element)
          else branchRefs.current.delete(branch.id)
        }}
        className={'sa-branch sa-tone-' + branch.tone + (active ? ' is-active' : '')}
      >
        <button
          type="button"
          className="sa-branch-main"
          onClick={() => onSelect(branch.id)}
          aria-pressed={selectedNodeId === branch.id}
        >
          <span className="sa-branch-head">
            <span className="sa-branch-icon"><Icon name={branch.icon} size={14} /></span>
            <span className="sa-branch-label">{branch.label}</span>
            <span className="sa-branch-kind">{branch.kindLabel}</span>
          </span>
          <p className="sa-branch-text">{excerpt}</p>
          {branch.chips && branch.chips.length > 0 && (
            <span className="sa-branch-chips">
              {branch.chips.slice(0, 6).map(chip => <span className="sa-chip" key={chip}>{chip}</span>)}
              {branch.chips.length > 6 && <span className="sa-chip">+{branch.chips.length - 6}</span>}
            </span>
          )}
        </button>
        {branch.node && branch.node.children && branch.node.children.length > 0 && (
          <div className="sa-branch-children">
            {renderChildren(branch.node.children, 0, branch.tone)}
          </div>
        )}
      </article>
    )
  }

  return (
    <div className="sa-graph-wrap" ref={wrapRef}>
      <div className="sa-graph" ref={graphRef}>
        <svg className="sa-edges" width={dims.w} height={dims.h} aria-hidden="true" focusable="false">
          {edges.map(edge => <path key={edge.id} className={'sa-edge sa-tone-' + edge.tone} d={edge.d} />)}
        </svg>
        <div className="sa-root-row">
          <button
            type="button"
            ref={rootRef}
            className={'sa-root-node' + (selectedNodeId === 'root' ? ' is-active' : '')}
            onClick={() => onSelect('root')}
            aria-pressed={selectedNodeId === 'root'}
            aria-label={t('editor.rootAria')}
            title={t('editor.rootAria')}
          >
            <span className="sa-root-seal"><AtlasIcon size={24} active={selectedNodeId === 'root'} /></span>
            <span className="sa-root-copy">
              <span className="sa-root-kicker">{t('graph.rootKicker')}</span>
              <span className="sa-root-name" style={{ display: 'block' }}>{detail.name}</span>
              <span className="sa-root-meta" style={{ display: 'block' }}>
                {t('graph.rootMeta', { sections: detail.sectionCount, chars: detail.charCount })}
              </span>
            </span>
            {selectedNodeId === 'root' && <span className="sa-root-edit-dot">{t('graph.selectedTag')}</span>}
          </button>
        </div>
        {branches.length === 0 ? (
          <div className="sa-graph-empty">{t('graph.empty')}</div>
        ) : (
          <div className={'sa-graph-cols' + (oneColumn ? ' is-single' : '')}>
            {columns.map((column, columnIndex) => (
              column.length > 0 && (
                <div className="sa-graph-col" key={columnIndex}>
                  {column.map(renderBranch)}
                </div>
              )
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function EditorDock({ t, editor, detail, saving, onDraft, onSave, onReset, onCollapse, onReload, onOpenRaw }) {
  if (!editor) {
    return (
      <div className="sa-editor-dock">
        <div className="sa-editor-idle">
          <div className="sa-editor-idle-icon"><Icon name="edit" size={15} /></div>
          <div className="sa-editor-idle-copy">
            <strong>{t('editor.emptyTitle')}</strong>
            <span>{t('editor.emptyBody')}</span>
          </div>
        </div>
      </div>
    )
  }

  const readOnly = editor.readonly === true
  const title = editorTitle(editor, t)
  const fieldId = key => 'sa-edit-' + editor.nodeId.replace(/[^a-zA-Z0-9_-]/g, '-') + '-' + key
  const keyDown = event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault()
      event.stopPropagation()
      if (!readOnly && !saving) onSave()
    }
  }
  const fieldError = field => (
    editor.fieldError && editor.fieldError.field === field
      ? <div className="sa-field-error" role="alert">{editor.fieldError.message}</div>
      : null
  )

  return (
    <div className="sa-editor-dock" onKeyDown={keyDown}>
      <div className={'sa-editor-head sa-tone-' + editor.tone}>
        <span className="sa-editor-dot" />
        <span className="sa-editor-kicker">{t('editor.kicker')}</span>
        <span className="sa-editor-title" title={title}>{title}</span>
        {readOnly ? (
          <span className="sa-editor-state is-readonly"><Icon name="lock" size={11} />{t('side.readonly')}</span>
        ) : editor.dirty ? (
          <span className="sa-editor-state is-dirty"><Icon name="edit" size={11} />{t('editor.unsaved')}</span>
        ) : (
          <span className="sa-editor-state"><Icon name="check" size={11} />{t('editor.saved')}</span>
        )}
        <span className="sa-editor-spacer" />
        <button type="button" className="sa-iconbtn" title={t('editor.collapse')} aria-label={t('editor.collapse')} onClick={onCollapse}>
          <Icon name="x" size={15} />
        </button>
      </div>

      {editor.fmBroken && (
        <div className="sa-callout is-warn" style={{ marginTop: 8 }}>
          <Icon name="alert" size={14} />
          <span>{t('editor.fmBroken')}</span>
          <button type="button" className="sa-btn" onClick={onOpenRaw}>{t('editor.openRaw')}</button>
        </div>
      )}

      {editor.kind === 'root' && (
        <div className="sa-editor-fields">
          <div className="sa-field sa-field-wide">
            <label className="sa-field-label" htmlFor={fieldId('description')}>
              <span>{t('editor.descriptionLabel')}</span>
              <span className="sa-field-hint" title={t('editor.descriptionHint')}>{t('editor.descriptionHint')}</span>
            </label>
            <textarea
              id={fieldId('description')}
              className="sa-textarea"
              rows={2}
              value={editor.draft.description}
              disabled={readOnly || editor.fmBroken}
              onChange={event => onDraft('description', event.target.value)}
              placeholder={t('editor.descriptionHint')}
            />
            {fieldError('description')}
          </div>
          <div className="sa-field">
            <label className="sa-field-label" htmlFor={fieldId('whenToUse')}>
              <span>{t('editor.whenLabel')}</span>
              <span className="sa-field-hint" title={t('editor.whenHint')}>{t('editor.whenHint')}</span>
            </label>
            <textarea
              id={fieldId('whenToUse')}
              className="sa-textarea"
              rows={2}
              value={editor.draft.whenToUse}
              disabled={readOnly || editor.fmBroken}
              onChange={event => onDraft('whenToUse', event.target.value)}
              placeholder={t('editor.whenHint')}
            />
          </div>
          <div className="sa-field">
            <label className="sa-field-label" htmlFor={fieldId('version')}>
              <span>{t('editor.versionLabel')}</span>
              <span className="sa-field-hint" title={t('editor.versionHint')}>{t('editor.versionHint')}</span>
            </label>
            <input
              id={fieldId('version')}
              className="sa-input"
              type="text"
              value={editor.draft.version}
              maxLength={80}
              disabled={readOnly || editor.fmBroken}
              onChange={event => onDraft('version', event.target.value)}
              placeholder="1.0.0"
            />
          </div>
        </div>
      )}

      {editor.kind === 'meta' && (
        <div className="sa-editor-fields">
          <div className="sa-field sa-field-wide">
            <label className="sa-field-label" htmlFor={fieldId('text')}>
              <span>{editor.field === 'description' ? t('editor.descriptionLabel') : editor.field === 'whenToUse' ? t('editor.whenLabel') : t('editor.versionLabel')}</span>
              <span className="sa-field-hint" title={editor.field === 'description' ? t('editor.descriptionHint') : editor.field === 'whenToUse' ? t('editor.whenHint') : t('editor.versionHint')}>
                {editor.field === 'description' ? t('editor.descriptionHint') : editor.field === 'whenToUse' ? t('editor.whenHint') : t('editor.versionHint')}
              </span>
            </label>
            {editor.field === 'version' ? (
              <input
                id={fieldId('text')}
                className="sa-input"
                type="text"
                value={editor.draft.text}
                maxLength={80}
                disabled={readOnly || editor.fmBroken}
                onChange={event => onDraft('text', event.target.value)}
                placeholder="1.0.0"
              />
            ) : (
              <textarea
                id={fieldId('text')}
                className="sa-textarea"
                rows={editor.field === 'description' ? 3 : 2}
                value={editor.draft.text}
                disabled={readOnly || editor.fmBroken}
                onChange={event => onDraft('text', event.target.value)}
                placeholder={editor.field === 'description' ? t('editor.descriptionHint') : t('editor.whenHint')}
              />
            )}
            {fieldError('text')}
          </div>
        </div>
      )}

      {editor.kind === 'section' && (
        <div className="sa-editor-fields">
          {!editor.pseudo && (
            <div className="sa-field sa-field-wide">
              <label className="sa-field-label" htmlFor={fieldId('title')}>
                <span>{t('editor.sectionTitleLabel')}</span>
              </label>
              <input
                id={fieldId('title')}
                className="sa-input"
                type="text"
                value={editor.draft.title}
                maxLength={300}
                disabled={readOnly}
                onChange={event => onDraft('title', event.target.value)}
              />
              {fieldError('title')}
            </div>
          )}
          <div className="sa-field sa-field-wide">
            <label className="sa-field-label" htmlFor={fieldId('text')}>
              <span>{editor.pseudo ? t('editor.bodyTitle') : t('editor.sectionBodyLabel')}</span>
              <span className="sa-field-hint" title={t('editor.sectionBodyHint')}>{t('editor.sectionBodyHint')}</span>
            </label>
            <textarea
              id={fieldId('text')}
              className="sa-textarea"
              rows={3}
              value={editor.draft.text}
              disabled={readOnly}
              onChange={event => onDraft('text', event.target.value)}
              placeholder={t('graph.emptyNode')}
            />
          </div>
        </div>
      )}

      {editor.kind === 'resources' && (
        <>
          {(detail.resources && detail.resources.top && detail.resources.top.length > 0) ? (
            <div className="sa-resource-list">
              {detail.resources.top.map(item => (
                <span className="sa-resource-item" key={item.name}>
                  <Icon name={item.kind === 'dir' ? 'folder' : 'file'} size={13} />
                  <span className="sa-resource-name" title={item.name}>{item.name}</span>
                </span>
              ))}
            </div>
          ) : (
            <p className="sa-empty-inline" style={{ marginTop: 8 }}>{t('editor.resourcesEmpty')}</p>
          )}
          <p className="sa-resource-note">{t('editor.resourcesHint')}</p>
        </>
      )}

      {editor.kind !== 'resources' && (
        <div className="sa-editor-foot">
          {!readOnly && (
            <button type="button" className="sa-btn sa-btn-primary" onClick={onSave} disabled={!editor.dirty || saving}>
              {saving ? <span className="sa-spinner" /> : <Icon name="check" size={14} />}
              {saving ? t('editor.saving') : t('editor.save')}
            </button>
          )}
          {!readOnly && (
            <button type="button" className="sa-btn" onClick={onReset} disabled={!editor.dirty || saving}>
              {t('editor.reset')}
            </button>
          )}
          <button type="button" className="sa-btn" onClick={onOpenRaw}>
            <Icon name="fileCode" size={13} /> {t('editor.openRaw')}
          </button>
          <span className="sa-editor-spacer" />
          {!readOnly && <span className="sa-editor-shortcut">{t('editor.ctrlS')}</span>}
        </div>
      )}

      {editor.conflict && (
        <div className="sa-conflict" role="alert">
          <Icon name="alert" size={13} />
          <span>{editor.conflict}</span>
          <button type="button" className="sa-btn" onClick={onReload}>{t('editor.reloadFile')}</button>
        </div>
      )}
    </div>
  )
}

function proposalTargetLabel(t, proposal, detail) {
  if (!proposal) return ''
  if (proposal.target === 'description') return t('ai.target.description')
  if (proposal.target === 'whenToUse') return t('ai.target.whenToUse')
  if (proposal.target === 'version') return t('ai.target.version')
  if (proposal.target === 'section') {
    const section = findSection(detail.tree, proposal.sectionId)
    return t('ai.target.section', { title: (section && section.title) || proposal.title || '—' })
  }
  if (proposal.target === 'newSection') return t('ai.target.newSection', { title: proposal.title || '—' })
  if (proposal.target === 'document') return t('ai.target.document')
  return String(proposal.target || '')
}

function proposalBeforeText(t, proposal, detail) {
  if (!proposal) return ''
  const meta = detail.meta || {}
  if (proposal.target === 'description') return meta.description || t('ai.emptyValue')
  if (proposal.target === 'whenToUse') return meta.whenToUse || t('ai.emptyValue')
  if (proposal.target === 'version') return meta.version || t('ai.emptyValue')
  if (proposal.target === 'section') {
    const section = findSection(detail.tree, proposal.sectionId)
    return section ? (section.text || t('ai.emptyValue')) : ''
  }
  if (proposal.target === 'newSection') return t('ai.newSectionBefore')
  if (proposal.target === 'document') return detail.raw || t('ai.emptyValue')
  return ''
}

function AiPanel({ t, detail, editor, model, onApplied, showToast }) {
  const [messages, setMessages] = useState(() => loadChat(detail.name))
  const [input, setInput] = useState(() => loadDraft(detail.name))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [applyingId, setApplyingId] = useState(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const abortRef = useRef(null)
  const stopRequestedRef = useRef(false)
  const mountedRef = useRef(true)
  const listRef = useRef(null)
  const inputRef = useRef(input)
  inputRef.current = input
  const pendingRequestRef = useRef(null)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      if (abortRef.current && pendingRequestRef.current) {
        const pending = pendingRequestRef.current
        saveChat(detail.name, pending.prior)
        saveDraft(detail.name, inputRef.current.trim() ? inputRef.current : pending.prompt)
      }
      abortRef.current?.abort()
    }
  }, [])

  useEffect(() => {
    saveChat(detail.name, messages)
  }, [messages, detail.name])

  useEffect(() => {
    saveDraft(detail.name, input)
  }, [input, detail.name])

  useEffect(() => {
    const el = listRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages.length, busy, applyingId])

  const hasFocus = Boolean(editor && (editor.kind === 'section' || editor.kind === 'meta'))
  const suggestions = [
    { key: 'polish', label: t('ai.suggestPolish'), prompt: t('ai.suggestPolishPrompt') },
    {
      key: 'rewrite',
      label: hasFocus ? t('ai.suggestRewrite') : t('ai.suggestRewriteNoFocus'),
      prompt: hasFocus ? t('ai.suggestRewritePrompt') : t('ai.suggestRewriteNoFocusPrompt'),
    },
    { key: 'check', label: t('ai.suggestCheck'), prompt: t('ai.suggestCheckPrompt') },
    { key: 'example', label: t('ai.suggestExample'), prompt: t('ai.suggestExamplePrompt') },
  ]

  async function send(override) {
    if (busy) return
    const prompt = String(override !== undefined ? override : input).trim()
    if (!prompt) return
    const prior = messages
    const userMessage = { id: newId('user'), role: 'user', text: prompt, at: Date.now() }
    const next = [...prior, userMessage]
    setMessages(next)
    setInput('')
    setError('')
    setBusy(true)
    setApplyingId(null)
    setConfirmClear(false)
    const controller = new AbortController()
    abortRef.current = controller
    stopRequestedRef.current = false
    pendingRequestRef.current = { prior, prompt }
    const history = prior
      .filter(message => message.role === 'user' || message.role === 'assistant')
      .slice(-14)
      .map(message => ({
        id: message.id,
        role: message.role,
        text: String(message.raw || message.text || ''),
        provider: message.provider || '',
        model: message.model || '',
      }))
    try {
      const data = await apiRequest('POST', '/chat', {
        path: detail.path,
        messages: history,
        text: prompt,
        focus: buildFocus(editor, t),
      }, controller.signal)
      if (controller.signal.aborted) {
        const aborted = new Error('aborted')
        aborted.name = 'AbortError'
        throw aborted
      }
      if (!mountedRef.current) return
      const reply = data.reply || t('ai.emptyReply')
      const raw = reply + (data.proposal ? '\n\n```skill-patch\n' + JSON.stringify(data.proposal) + '\n```' : '')
      const assistant = {
        id: newId('assistant'),
        role: 'assistant',
        text: reply,
        raw,
        proposal: data.proposal || null,
        baseRevision: data.revision || detail.revision,
        warning: data.warning || '',
        provider: data.provider || model?.provider || '',
        model: data.model || model?.model || '',
        applied: false,
        dismissed: false,
        applyError: '',
        at: Date.now(),
      }
      setMessages([...next, assistant])
      pendingRequestRef.current = null
    } catch (requestError) {
      if (!mountedRef.current) return
      if (controller.signal.aborted) {
        setMessages(prior)
        setInput(prompt)
        setError('')
        if (stopRequestedRef.current) showToast(t('ai.stopped'), 'info')
        return
      }
      setMessages(prior)
      setInput(prompt)
      setError(requestError.message || t('ai.error'))
    } finally {
      if (abortRef.current === controller) abortRef.current = null
      pendingRequestRef.current = null
      stopRequestedRef.current = false
      if (mountedRef.current) setBusy(false)
    }
  }

  function stopGeneration() {
    stopRequestedRef.current = true
    abortRef.current?.abort()
  }

  function clearChat() {
    if (busy) return
    setMessages([])
    setError('')
    setConfirmClear(false)
    forgetChat(detail.name)
  }

  function dismissProposal(messageId) {
    setMessages(previous => previous.map(message => (
      message.id === messageId ? { ...message, dismissed: true } : message
    )))
  }

  async function applyProposal(message) {
    if (!message.proposal || message.applied || applyingId !== null) return
    if (!detail.editable) {
      showToast(t('ai.proposalReadonly'), 'warn')
      return
    }
    if (editor?.dirty) {
      showToast(t('ai.proposalDirty'), 'warn')
      return
    }
    setApplyingId(message.id)
    try {
      const data = await apiRequest('POST', '/apply-proposal', {
        path: detail.path,
        revision: detail.revision,
        proposal: message.proposal,
      })
      if (!mountedRef.current) return
      setMessages(previous => previous.map(item => (
        item.id === message.id ? { ...item, applied: true, applyError: '', dismissed: false } : item
      )))
      onApplied(data.skill)
      showToast(t('ai.proposalAppliedToast'), 'success')
    } catch (applyError) {
      if (!mountedRef.current) return
      const messageText = applyError.code === 'section-missing'
        ? t('ai.proposalExpired')
        : (applyError.message || t('ai.applyError'))
      setMessages(previous => previous.map(item => (
        item.id === message.id ? { ...item, applyError: messageText } : item
      )))
      showToast(messageText, 'error')
    } finally {
      if (mountedRef.current) setApplyingId(null)
    }
  }

  function handleInputKeyDown(event) {
    const composing = event.nativeEvent?.isComposing || event.keyCode === 229
    if (event.key === 'Enter' && !event.shiftKey && !composing) {
      event.preventDefault()
      if (!busy) void send()
    }
  }

  return (
    <>
      <div className="sa-ai-head">
        <div className="sa-ai-title-row">
          <div className="sa-ai-badge"><Icon name="sparkles" size={16} /></div>
          <div className="sa-ai-title-copy">
            <h2 className="sa-ai-title">{t('ai.title')}</h2>
            <div className="sa-ai-subtitle">{t('ai.subtitle')}</div>
          </div>
          <span
            className="sa-model-chip"
            title={model ? t('ai.model') + ': ' + model.provider + ' / ' + model.model : t('ai.noModel')}
          >
            {model ? model.model : t('ai.noModel')}
          </span>
        </div>
        <div className="sa-ai-context">
          <span>{t('ai.contextPrefix')}</span>
          <span className="sa-ctx-chip" title={detail.name}>
            <Icon name="map" size={10} /> {detail.name}
          </span>
          {editor && (
            <span className="sa-ctx-chip is-focus" title={focusDisplay(editor, t)}>
              <Icon name="edit" size={10} /> {t('ai.focusPrefix')} · {focusDisplay(editor, t)}
            </span>
          )}
        </div>
      </div>

      <div className="sa-ai-messages" ref={listRef} aria-live="polite">
        {messages.length === 0 && !busy && (
          <div className="sa-ai-empty">
            <div className="sa-ai-empty-orb"><Icon name="sparkles" size={22} /></div>
            <h3>{t('ai.emptyTitle')}</h3>
            <p>{t('ai.emptyBody')}</p>
            <div className="sa-ai-suggests">
              {suggestions.map(item => (
                <button
                  type="button"
                  key={item.key}
                  className="sa-suggest"
                  onClick={() => { void send(item.prompt) }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map(message => {
          const isUser = message.role === 'user'
          const proposal = message.proposal
          const stale = Boolean(proposal && message.baseRevision && message.baseRevision !== detail.revision && !message.applied)
          const applying = applyingId === message.id
          const targetLabel = proposal ? proposalTargetLabel(t, proposal, detail) : ''
          const beforeText = proposal ? proposalBeforeText(t, proposal, detail) : ''
          return (
            <div key={message.id} className={'sa-msg ' + (isUser ? 'is-user' : 'is-assistant')}>
              <div className="sa-msg-role">{isUser ? t('ai.you') : t('ai.assistant')}</div>
              <div className="sa-msg-bubble">{message.text}</div>
              {!isUser && proposal && !message.dismissed && (
                <div className={'sa-proposal' + (message.applied ? ' is-applied' : '')}>
                  <div className="sa-proposal-head">
                    <Icon name={message.applied ? 'check' : 'sparkles'} size={13} />
                    <span>{t('ai.proposal')}</span>
                    <span className="sa-proposal-target" title={targetLabel}>{targetLabel}</span>
                  </div>
                  <div className="sa-proposal-body">
                    {proposal.summary && <div className="sa-proposal-summary">{proposal.summary}</div>}
                    <div className="sa-diff">
                      <div className="sa-diff-block">
                        <div className="sa-diff-label">{t('ai.before')}</div>
                        <pre className="sa-proposal-text is-before">{beforeText || t('ai.emptyValue')}</pre>
                      </div>
                      <div className="sa-diff-block">
                        <div className="sa-diff-label">{t('ai.after')}</div>
                        <pre className="sa-proposal-text is-after">{proposal.content || t('ai.emptyValue')}</pre>
                      </div>
                    </div>
                  </div>
                  <div className="sa-proposal-foot">
                    {message.applied ? (
                      <span className="sa-tag is-on"><Icon name="check" size={11} /> {t('ai.proposalApplied')}</span>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="sa-btn sa-btn-primary"
                          disabled={!detail.editable || stale || applyingId !== null}
                          onClick={() => { void applyProposal(message) }}
                        >
                          {applying ? <span className="sa-spinner" /> : <Icon name="check" size={13} />}
                          {applying ? t('ai.proposalApplying') : t('ai.proposalApply')}
                        </button>
                        <button
                          type="button"
                          className="sa-btn"
                          disabled={applying}
                          onClick={() => dismissProposal(message.id)}
                        >
                          {t('ai.proposalDismiss')}
                        </button>
                      </>
                    )}
                    {!detail.editable && !message.applied && <p className="sa-proposal-note">{t('ai.proposalReadonly')}</p>}
                    {stale && !message.applied && <p className="sa-proposal-note">{t('ai.proposalStale')}</p>}
                    {message.applyError && <p className="sa-proposal-error">{message.applyError}</p>}
                  </div>
                </div>
              )}
              {!isUser && message.warning && <p className="sa-proposal-note">{message.warning}</p>}
            </div>
          )
        })}

        {busy && (
          <div className="sa-ai-typing">
            <span className="sa-typing-dots"><i /><i /><i /></span>
            <span>{t('ai.sending')}</span>
          </div>
        )}
      </div>

      <div className="sa-ai-composer">
        {editor?.dirty && detail.editable && <p className="sa-ai-ro">{t('ai.unsavedDraft')}</p>}
        {!detail.editable && <p className="sa-ai-ro">{t('ai.readonlyNote')}</p>}
        {error && <p className="sa-ai-error" role="alert">{error}</p>}
        {confirmClear && (
          <div className="sa-ai-clear-confirm" role="alert">
            <span>{t('ai.clearConfirm')}</span>
            <div className="sa-ai-clear-actions">
              <button type="button" className="sa-btn" onClick={() => setConfirmClear(false)}>{t('common.cancel')}</button>
              <button type="button" className="sa-btn sa-btn-danger" onClick={clearChat}>{t('ai.clear')}</button>
            </div>
          </div>
        )}
        <div className="sa-ai-inputwrap">
          <textarea
            className="sa-ai-input"
            rows={2}
            value={input}
            onChange={event => setInput(event.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder={t('ai.placeholder')}
            aria-label={t('ai.placeholder')}
            spellCheck="false"
          />
          <div className="sa-ai-tools">
            <button
              type="button"
              className="sa-iconbtn"
              title={t('ai.clear')}
              aria-label={t('ai.clearAria')}
              onClick={() => setConfirmClear(true)}
              disabled={busy || messages.length === 0}
            >
              <Icon name="trash" size={14} />
            </button>
            <span className="sa-spacer" />
            {busy ? (
              <button type="button" className="sa-btn" onClick={stopGeneration}>
                <Icon name="stop" size={13} /> {t('ai.stop')}
              </button>
            ) : (
              <button
                type="button"
                className="sa-btn sa-btn-primary"
                onClick={() => { void send() }}
                disabled={!input.trim()}
              >
                <Icon name="send" size={13} /> {t('ai.send')}
              </button>
            )}
          </div>
        </div>
        <div className="sa-ai-hint">
          <span>{t('ai.chatLocally')}</span>
          <span>·</span>
          <span>{t('ai.model')}: {model ? model.provider + ' / ' + model.model : t('ai.noModel')}</span>
        </div>
      </div>
    </>
  )
}

function ModalLayer({ children, onClose, className = '', label = '', raw = false }) {
  const dialogRef = useRef(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    const dialog = dialogRef.current
    const previous = document.activeElement
    const focusable = () => {
      if (!dialog) return []
      return Array.from(dialog.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'))
        .filter(element => element.getClientRects().length > 0)
    }
    const preferred = dialog?.querySelector('[data-autofocus]')
    const first = preferred || focusable()[0]
    if (first) first.focus({ preventScroll: true })
    const onKeyDown = event => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        closeRef.current?.()
        return
      }
      if (event.key !== 'Tab') return
      const items = focusable()
      if (items.length === 0) {
        event.preventDefault()
        return
      }
      const firstItem = items[0]
      const lastItem = items[items.length - 1]
      if (event.shiftKey && (document.activeElement === firstItem || !dialog.contains(document.activeElement))) {
        event.preventDefault()
        lastItem.focus()
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault()
        firstItem.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      if (previous && typeof previous.focus === 'function') previous.focus({ preventScroll: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return createPortal(
    <div
      className="sa-modal-layer"
      onMouseDown={event => {
        if (event.target === event.currentTarget) closeRef.current?.()
      }}
    >
      <div
        ref={dialogRef}
        className={'sa-modal' + (raw ? ' sa-modal-raw' : '') + (className ? ' ' + className : '')}
        role="dialog"
        aria-modal="true"
        aria-label={label || undefined}
      >
        {children}
      </div>
    </div>,
    document.body,
  )
}

function GuardModal({ t, modal, onCancel, onDiscard }) {
  const kind = modal.pending?.kind
  const bodyKey = kind === 'switch-skill'
    ? 'guard.switchSkillBody'
    : kind === 'refresh'
        ? 'guard.refreshBody'
        : kind === 'open-raw'
          ? 'guard.openRawBody'
          : kind === 'open-create'
            ? 'guard.openCreateBody'
            : kind === 'open-install'
              ? 'guard.openInstallBody'
              : 'guard.switchNodeBody'
  return (
    <ModalLayer onClose={onCancel} label={t('guard.title')}>
      <div className="sa-modal-head">
        <div className="sa-modal-icon" style={{ borderColor: 'color-mix(in srgb, var(--warn) 28%, var(--border))', background: 'color-mix(in srgb, var(--warn) 9%, var(--bg-1))', color: 'var(--warn)' }}>
          <Icon name="alert" size={18} />
        </div>
        <div className="sa-modal-headcopy">
          <h2 className="sa-modal-title">{t('guard.title')}</h2>
          <p className="sa-modal-sub">{t(bodyKey)}</p>
        </div>
        <button type="button" className="sa-iconbtn" onClick={onCancel} title={t('common.close')} aria-label={t('common.close')}>
          <Icon name="x" size={16} />
        </button>
      </div>
      <div className="sa-modal-foot">
        <button type="button" className="sa-btn" onClick={onCancel} data-autofocus>{t('guard.keep')}</button>
        <button type="button" className="sa-btn sa-btn-primary" onClick={onDiscard}>{t('guard.discard')}</button>
      </div>
    </ModalLayer>
  )
}

function CopyTags({ t, copy, primary }) {
  const git = copy.git
  const gitToneClass = gitTone(git) === 'success'
    ? 'is-on'
    : gitTone(git) === 'danger'
      ? 'is-danger'
      : gitTone(git) === 'warn'
        ? 'is-warn'
        : ''
  return (
    <>
      {primary && <span className="sa-tag is-brand">{t('locations.primary')}</span>}
      <span className={'sa-tag ' + (copy.editable && !copy.protected ? 'is-brand' : '')}>
        {copy.editable && !copy.protected ? t('locations.editable') : t('locations.readonly')}
      </span>
      <span className={'sa-tag ' + (copy.dshUsable ? 'is-on' : '')}>
        {t(copy.dshUsable ? 'locations.dshOn' : 'locations.dshOff')}
      </span>
      <span className={'sa-tag ' + (copy.codexUsable ? 'is-on' : '')}>
        {t(copy.codexUsable ? 'locations.codexOn' : 'locations.codexOff')}
      </span>
      {(copy.validDsh === false && copy.validCodex === false) && <span className="sa-tag is-danger">{t('locations.invalid')}</span>}
      {copy.dshShadowed && <span className="sa-tag is-warn">{t('locations.shadowed')}</span>}
      {git && (
        <span className={'sa-tag ' + gitToneClass} title={gitDetailText(t, git)}>
          <Icon name={gitIcon(git)} size={10} /> {gitShortLabel(t, git)}
        </span>
      )}
    </>
  )
}

function CopyTop({ t, copy }) {
  return (
    <span className="sa-copy-top">
      <span>{rootLabel(t, copy.rootKey)}</span>
      {copy.scope === 'project' && <span className="sa-tag is-brand">{t('root.project')}</span>}
      {copy.scope === 'user' && <span className="sa-tag">{t('root.global')}</span>}
      {copy.isFlat && <span className="sa-tag">*.md</span>}
      {copy.isSymlink && <span className="sa-tag">symlink</span>}
    </span>
  )
}

function DeleteModal({ t, name, group, onClose, onDeleted }) {
  const editableCopies = group.copies.filter(copy => copy.editable && !copy.protected)
  const readonlyCopies = group.copies.filter(copy => !(copy.editable && !copy.protected))
  const modalTitle = t(readonlyCopies.length > 0 ? 'delete.titleWithReadonly' : 'delete.title')
  const [selectedPaths, setSelectedPaths] = useState(() => editableCopies.map(copy => copy.path))
  const [confirmText, setConfirmText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const requestClose = () => {
    if (!busy) onClose()
  }
  const toggle = path => {
    if (busy) return
    setSelectedPaths(previous => (previous.includes(path) ? previous.filter(item => item !== path) : [...previous, path]))
  }
  async function performDelete() {
    if (busy) return
    if (selectedPaths.length === 0) {
      setError(t('delete.selectAtLeastOne'))
      return
    }
    if (confirmText !== name) {
      setError(t('delete.confirmMismatch'))
      return
    }
    setBusy(true)
    setError('')
    try {
      const result = await apiRequest('POST', '/delete', {
        name,
        confirmName: confirmText,
        paths: selectedPaths,
      })
      onDeleted(result)
    } catch (deleteError) {
      setError(deleteError.message || t('delete.error'))
      setBusy(false)
    }
  }
  return (
    <ModalLayer onClose={requestClose} label={modalTitle}>
      <div className="sa-modal-head">
        <div className="sa-modal-icon is-danger"><Icon name="trash" size={18} /></div>
        <div className="sa-modal-headcopy">
          <h2 className="sa-modal-title">{modalTitle}</h2>
        </div>
        <button type="button" className="sa-iconbtn" onClick={requestClose} disabled={busy} title={t('common.close')} aria-label={t('common.close')}>
          <Icon name="x" size={16} />
        </button>
      </div>
      <div className="sa-modal-body">
        <div className="sa-callout is-danger">
          <Icon name="alert" size={15} />
          <span>{t('delete.warning')}</span>
        </div>
        {editableCopies.length === 0 ? (
          <div className="sa-callout">
            <Icon name="lock" size={15} />
            <span>{t('delete.cannot')}</span>
          </div>
        ) : (
          <>
            <div>
              <h3 className="sa-section-label" style={{ marginBottom: 6 }}>{t('delete.locations')}</h3>
              <div className="sa-copy-list">
                {editableCopies.map(copy => (
                  <label className="sa-copy-item" key={copy.path}>
                    <input
                      type="checkbox"
                      checked={selectedPaths.includes(copy.path)}
                      onChange={() => toggle(copy.path)}
                      disabled={busy}
                    />
                    <span className="sa-copy-main">
                      <CopyTop t={t} copy={copy} />
                      <span className="sa-copy-path" style={{ display: 'block' }}>{copy.path}</span>
                      <span className="sa-copy-tags">
                        <CopyTags t={t} copy={copy} primary={group.primaryPath === copy.path} />
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
            {readonlyCopies.length > 0 && (
              <div>
                <h3 className="sa-section-label" style={{ marginBottom: 6 }}>{t('delete.readonlyGroup')}</h3>
                <div className="sa-copy-list">
                  {readonlyCopies.map(copy => (
                    <div className="sa-copy-item is-disabled" key={copy.path}>
                      <span className="sa-copy-main">
                        <CopyTop t={t} copy={copy} />
                        <span className="sa-copy-path" style={{ display: 'block' }}>{copy.path}</span>
                        <span className="sa-copy-tags"><CopyTags t={t} copy={copy} primary={false} /></span>
                      </span>
                    </div>
                  ))}
                </div>
                <div className="sa-callout" style={{ marginTop: 7 }}>
                  <Icon name="lock" size={14} />
                  <span>{t('delete.readonlyNote')}</span>
                </div>
              </div>
            )}
            <div className="sa-field">
              <label className="sa-field-label" htmlFor="sa-delete-confirm">
                <span>{t('delete.typeHint', { name })}</span>
              </label>
              <input
                id="sa-delete-confirm"
                className="sa-input"
                type="text"
                value={confirmText}
                onChange={event => setConfirmText(event.target.value)}
                placeholder={t('delete.placeholder', { name })}
                autoComplete="off"
                spellCheck="false"
                disabled={busy}
                data-autofocus
              />
            </div>
            {error && <p className="sa-modal-error" role="alert">{error}</p>}
          </>
        )}
      </div>
      <div className="sa-modal-foot">
        <button type="button" className="sa-btn" onClick={requestClose} disabled={busy}>{t('common.cancel')}</button>
        {editableCopies.length > 0 && (
          <button
            type="button"
            className="sa-btn sa-btn-danger-solid"
            onClick={() => { void performDelete() }}
            disabled={busy || confirmText !== name || selectedPaths.length === 0}
          >
            {busy ? <span className="sa-spinner" /> : <Icon name="trash" size={14} />}
            {busy ? t('delete.deleting') : t('delete.action', { count: selectedPaths.length })}
          </button>
        )}
      </div>
    </ModalLayer>
  )
}

function LocationsModal({ t, group, onClose }) {
  return (
    <ModalLayer onClose={onClose} className="sa-modal-wide" label={t('locations.title')}>
      <div className="sa-modal-head">
        <div className="sa-modal-icon"><Icon name="location" size={18} /></div>
        <div className="sa-modal-headcopy">
          <h2 className="sa-modal-title">{t('locations.title')}</h2>
          <p className="sa-modal-sub">{t('locations.body')}</p>
        </div>
        <button type="button" className="sa-iconbtn" onClick={onClose} title={t('common.close')} aria-label={t('common.close')} data-autofocus>
          <Icon name="x" size={16} />
        </button>
      </div>
      <div className="sa-modal-body">
        <div className="sa-copy-list">
          {group.copies.map(copy => (
            <div className="sa-copy-item" key={copy.path} style={{ opacity: copy.editable ? 1 : 0.85 }}>
              <span className="sa-copy-main">
                <CopyTop t={t} copy={copy} />
                <span className="sa-copy-path" style={{ display: 'block' }}>{copy.path}</span>
                <span className="sa-copy-tags">
                  <CopyTags t={t} copy={copy} primary={group.primaryPath === copy.path} />
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="sa-modal-foot">
        <button type="button" className="sa-btn sa-btn-primary" onClick={onClose}>{t('common.close')}</button>
      </div>
    </ModalLayer>
  )
}

function CreateModal({ t, catalog, onClose, onCreated }) {
  const createRoots = catalog.createRoots || []
  const existingNames = (catalog.skills || []).map(skill => skill.name)
  const preferred = createRoots.find(root => root.key === 'user-agents')?.key
    || createRoots[0]?.key
    || 'user-agents'
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [whenToUse, setWhenToUse] = useState('')
  const [version, setVersion] = useState('')
  const [rootKey, setRootKey] = useState(preferred)
  const [body, setBody] = useState('')
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const selectedRoot = createRoots.find(root => root.key === rootKey) || null
  const nameInvalid = !name || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) || name.length > 64
  const nameExists = Boolean(name) && existingNames.includes(name)
  const nameError = (tried || name) && nameExists
    ? t('create.nameExists')
    : (tried || name) && nameInvalid
      ? t('create.nameInvalid')
      : ''
  const descriptionError = tried && !description.trim() ? t('create.descriptionRequired') : ''
  const requestClose = () => {
    if (!busy) onClose()
  }
  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setTried(true)
    setError('')
    if (nameInvalid || nameExists || !description.trim()) return
    setBusy(true)
    try {
      const result = await apiRequest('POST', '/create', {
        name,
        description,
        whenToUse,
        version,
        rootKey,
        body,
      })
      onCreated(result)
    } catch (createError) {
      const mapped = {
        'name-exists': t('create.nameExists'),
        'bad-name': t('create.nameInvalid'),
        'name-too-long': t('create.nameInvalid'),
        'description-required': t('create.descriptionRequired'),
      }[createError.code]
      setError(mapped || createError.message || t('create.error'))
      setBusy(false)
    }
  }
  const rootCapability = selectedRoot
    ? (selectedRoot.dsh && selectedRoot.codex ? t('root.shared') : selectedRoot.dsh ? t('root.dshOnly') : t('root.codexOnly'))
    : ''
  return (
    <ModalLayer onClose={requestClose} className="sa-modal-wide" label={t('create.title')}>
      <div className="sa-modal-head">
        <div className="sa-modal-icon"><Icon name="plus" size={18} /></div>
        <div className="sa-modal-headcopy">
          <h2 className="sa-modal-title">{t('create.title')}</h2>
          <p className="sa-modal-sub">{t('create.subtitle')}</p>
        </div>
        <button type="button" className="sa-iconbtn" onClick={requestClose} disabled={busy} title={t('common.close')} aria-label={t('common.close')}>
          <Icon name="x" size={16} />
        </button>
      </div>
      <form onSubmit={submit} noValidate>
        <div className="sa-modal-body">
          <div className="sa-form-grid">
            <div className="sa-field">
              <label className="sa-field-label" htmlFor="sa-create-name">
                <span>{t('create.name')}</span>
              </label>
              <input
                id="sa-create-name"
                className="sa-input"
                type="text"
                value={name}
                onChange={event => setName(event.target.value)}
                placeholder={t('create.namePlaceholder')}
                maxLength={80}
                autoComplete="off"
                spellCheck="false"
                disabled={busy}
                data-autofocus
              />
              <div className="sa-field-hint" style={{ display: 'block', marginTop: 4, whiteSpace: 'normal' }}>{t('create.nameHint')}</div>
              {nameError && <div className="sa-field-error" role="alert">{nameError}</div>}
            </div>
            <div className="sa-field">
              <label className="sa-field-label" htmlFor="sa-create-root">
                <span>{t('create.root')}</span>
              </label>
              <select
                id="sa-create-root"
                className="sa-input sa-form-select"
                value={rootKey}
                onChange={event => setRootKey(event.target.value)}
                disabled={busy || createRoots.length === 0}
              >
                {createRoots.map(root => (
                  <option key={root.key} value={root.key}>
                    {rootLabel(t, root.key)} · {root.dsh && root.codex ? t('root.shared') : root.dsh ? t('root.dshOnly') : t('root.codexOnly')}
                  </option>
                ))}
              </select>
              {selectedRoot && (
                <div className="sa-field-hint" style={{ display: 'block', marginTop: 4, whiteSpace: 'normal', overflowWrap: 'anywhere' }} title={selectedRoot.dir}>
                  {rootCapability} · {selectedRoot.dir}
                </div>
              )}
              <div className="sa-field-hint" style={{ display: 'block', marginTop: 3, whiteSpace: 'normal' }}>{t('create.rootHint')}</div>
            </div>
            <div className="sa-field sa-field-wide">
              <label className="sa-field-label" htmlFor="sa-create-description">
                <span>{t('create.description')}</span>
              </label>
              <textarea
                id="sa-create-description"
                className="sa-textarea"
                rows={2}
                value={description}
                onChange={event => setDescription(event.target.value)}
                placeholder={t('create.descriptionPlaceholder')}
                disabled={busy}
              />
              {descriptionError && <div className="sa-field-error" role="alert">{descriptionError}</div>}
            </div>
            <div className="sa-field">
              <label className="sa-field-label" htmlFor="sa-create-when">
                <span>{t('create.when')}</span>
              </label>
              <textarea
                id="sa-create-when"
                className="sa-textarea"
                rows={2}
                value={whenToUse}
                onChange={event => setWhenToUse(event.target.value)}
                placeholder={t('create.whenPlaceholder')}
                disabled={busy}
              />
            </div>
            <div className="sa-field">
              <label className="sa-field-label" htmlFor="sa-create-version">
                <span>{t('create.version')}</span>
              </label>
              <input
                id="sa-create-version"
                className="sa-input"
                type="text"
                value={version}
                onChange={event => setVersion(event.target.value)}
                placeholder={t('create.versionPlaceholder')}
                maxLength={80}
                disabled={busy}
              />
            </div>
            <div className="sa-field sa-field-wide">
              <label className="sa-field-label" htmlFor="sa-create-body">
                <span>{t('create.body')}</span>
              </label>
              <textarea
                id="sa-create-body"
                className="sa-textarea"
                rows={4}
                value={body}
                onChange={event => setBody(event.target.value)}
                placeholder={t('create.bodyPlaceholder')}
                disabled={busy}
              />
            </div>
          </div>
          {error && <p className="sa-modal-error" role="alert">{error}</p>}
        </div>
        <div className="sa-modal-foot">
          <button type="button" className="sa-btn" onClick={requestClose} disabled={busy}>{t('common.cancel')}</button>
          <button type="submit" className="sa-btn sa-btn-primary" disabled={busy || createRoots.length === 0}>
            {busy ? <span className="sa-spinner" /> : <Icon name="plus" size={14} />}
            {busy ? t('create.creating') : t('create.action')}
          </button>
        </div>
      </form>
    </ModalLayer>
  )
}

function RawModal({ t, detail, onClose, onSaved }) {
  const editable = detail.editable === true
  const [text, setText] = useState(detail.raw)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [discardConfirm, setDiscardConfirm] = useState(false)
  const textareaRef = useRef(null)
  const dirty = text !== detail.raw
  const requestClose = () => {
    if (busy) return
    if (dirty) setDiscardConfirm(true)
    else onClose()
  }
  async function save() {
    if (!editable || busy || !dirty) return
    setBusy(true)
    setError('')
    try {
      const data = await apiRequest('POST', '/save-document', {
        path: detail.path,
        revision: detail.revision,
        content: text,
      })
      onSaved(data.skill)
    } catch (saveError) {
      setError(saveError.message || t('raw.errorFallback'))
      setBusy(false)
    }
  }
  function onKeyDown(event) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault()
      event.stopPropagation()
      if (editable && dirty && !busy) void save()
    }
  }
  return (
    <ModalLayer onClose={requestClose} raw label={t('raw.title')}>
      <div className="sa-modal-head">
        <div className="sa-modal-icon"><Icon name="fileCode" size={18} /></div>
        <div className="sa-modal-headcopy">
          <h2 className="sa-modal-title">{t('raw.title')} <span style={{ color: 'var(--muted)', fontWeight: 500, fontSize: 12 }}>· {detail.name}</span></h2>
        </div>
        <button type="button" className="sa-iconbtn" onClick={requestClose} disabled={busy} title={t('common.close')} aria-label={t('common.close')}>
          <Icon name="x" size={16} />
        </button>
      </div>
      <div className="sa-raw-body">
        <div className={'sa-callout ' + (editable ? '' : 'is-warn')}>
          <Icon name={editable ? 'info' : 'lock'} size={14} />
          <span>{editable ? t('raw.warning') : t('editor.readonly')}</span>
        </div>
        {error && <p className="sa-modal-error" role="alert">{error}</p>}
        <textarea
          ref={textareaRef}
          className="sa-raw-editor"
          value={text}
          onChange={event => setText(event.target.value)}
          onKeyDown={onKeyDown}
          readOnly={!editable || busy}
          spellCheck="false"
          autoCapitalize="off"
          autoCorrect="off"
          aria-label={t('raw.title')}
          data-autofocus
        />
        <div className="sa-raw-meta">
          <span>{t('raw.chars', { count: text.length })}</span>
          <span>{t('raw.lines', { count: text.split('\n').length })}</span>
          {dirty && <span style={{ color: 'var(--warn)' }}>{t('editor.unsaved')}</span>}
        </div>
        {discardConfirm && (
          <div className="sa-raw-confirm" role="alert">
            <Icon name="alert" size={14} />
            <span><strong>{t('raw.discardTitle')}</strong> {t('raw.discardBody')}</span>
            <span style={{ flex: 1 }} />
            <button
              type="button"
              className="sa-btn"
              onClick={() => { setDiscardConfirm(false); if (textareaRef.current) textareaRef.current.focus() }}
            >
              {t('raw.keep')}
            </button>
            <button type="button" className="sa-btn sa-btn-danger" onClick={onClose}>{t('raw.discard')}</button>
          </div>
        )}
      </div>
      <div className="sa-raw-foot">
        <button type="button" className="sa-btn" onClick={requestClose} disabled={busy}>
          {editable ? t('common.close') : t('common.close')}
        </button>
        {editable && (
          <button
            type="button"
            className="sa-btn sa-btn-primary"
            onClick={() => { void save() }}
            disabled={!dirty || busy}
          >
            {busy ? <span className="sa-spinner" /> : <Icon name="check" size={14} />}
            {busy ? t('raw.saving') : t('raw.save')}
          </button>
        )}
      </div>
    </ModalLayer>
  )
}

function extractGitHubUrlFromText(value) {
  const text = String(value || '').trim()
  if (!text) return ''
  const match = text.match(/https?:\/\/(?:www\.)?(?:github\.com|raw\.githubusercontent\.com)\/[^\s<>"'`]+/i)
  if (!match) return ''
  return match[0].replace(/[)\]}>.,;!?，。；：、）】」』》”’]+$/u, '')
}

function formatInstallBytes(bytes) {
  const value = Number(bytes)
  if (!Number.isFinite(value) || value < 0) return '—'
  if (value < 1024) return value + ' B'
  if (value < 1024 * 1024) return Math.max(1, Math.round(value / 1024)) + ' KB'
  return (value / (1024 * 1024)).toFixed(value >= 10 * 1024 * 1024 ? 0 : 1) + ' MB'
}

function installCandidateIssues(skill, t) {
  const issues = []
  if ((skill.errors || []).includes('MISSING_DESCRIPTION')) issues.push(t('install.issueMissingDescription'))
  else if (!skill.valid) issues.push(t('install.issueInvalid'))
  if ((skill.errors || []).includes('SKILL_TOO_LARGE') || skill.tooLarge) issues.push(t('install.issueTooLarge'))
  if (skill.hasConflict) issues.push(t('install.issueConflict'))
  if (skill.duplicateInSource) issues.push(t('install.issueDuplicate'))
  return [...new Set(issues)]
}

function InstallModal({ t, catalog, onClose, onInstalled }) {
  const createRoots = catalog.createRoots || []
  const preferredRoot = createRoots.find(root => root.key === 'user-agents')?.key
    || createRoots[0]?.key
    || 'user-agents'
  const [url, setUrl] = useState('')
  const [inspectedUrl, setInspectedUrl] = useState('')
  const [phase, setPhase] = useState('idle')
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [selectedIds, setSelectedIds] = useState([])
  const [rootKey, setRootKey] = useState(preferredRoot)
  const [installing, setInstalling] = useState(false)
  const [installError, setInstallError] = useState('')
  const [clipboardDetected, setClipboardDetected] = useState(false)
  const [expandedCandidateId, setExpandedCandidateId] = useState(null)
  const mountedRef = useRef(true)
  const inspectAbortRef = useRef(null)
  const inspectRequestIdRef = useRef(null)

  function cancelActiveInspect() {
    const requestId = inspectRequestIdRef.current
    if (requestId) {
      inspectRequestIdRef.current = null
      void apiRequest('POST', '/install-cancel', { requestId }).catch(() => {})
    }
    inspectAbortRef.current?.abort()
    inspectAbortRef.current = null
  }

  async function runInspect(targetUrl, options = {}) {
    const value = String(targetUrl !== undefined ? targetUrl : url).trim()
    if (!value) {
      setError(t('install.urlRequired'))
      setPhase('error')
      return
    }
    cancelActiveInspect()
    if (!options.fromClipboard) setClipboardDetected(false)
    const requestId = 'inspect-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10)
    const controller = new AbortController()
    inspectAbortRef.current = controller
    inspectRequestIdRef.current = requestId
    setPhase('inspecting')
    setError('')
    setInstallError('')
    setResult(null)
    setSelectedIds([])
    setExpandedCandidateId(null)
    setInspectedUrl(value)
    try {
      const data = await apiRequest('POST', '/install-inspect', { url: value, requestId }, controller.signal)
      if (controller.signal.aborted || inspectRequestIdRef.current !== requestId || !mountedRef.current) return
      setResult(data)
      setSelectedIds((data.skills || []).filter(skill => skill.installable).map(skill => skill.id))
      setClipboardDetected(false)
      setPhase('ready')
    } catch (inspectError) {
      if (
        controller.signal.aborted
        || inspectRequestIdRef.current !== requestId
        || inspectError.name === 'AbortError'
        || inspectError.code === 'cancelled'
        || !mountedRef.current
      ) return
      setResult(null)
      setError(inspectError.message || t('install.inspectError'))
      setPhase('error')
    } finally {
      if (inspectAbortRef.current === controller) inspectAbortRef.current = null
      if (inspectRequestIdRef.current === requestId) inspectRequestIdRef.current = null
    }
  }

  useEffect(() => {
    mountedRef.current = true
    let cancelled = false
    ;(async () => {
      try {
        if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') return
        const clipboardText = await navigator.clipboard.readText()
        if (cancelled || !mountedRef.current) return
        const found = extractGitHubUrlFromText(clipboardText)
        if (!found) return
        setClipboardDetected(true)
        setUrl(found)
        void runInspect(found, { fromClipboard: true })
      } catch {}
    })()
    return () => {
      cancelled = true
      mountedRef.current = false
      cancelActiveInspect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function updateUrl(value) {
    setUrl(value)
    setClipboardDetected(false)
    if (phase === 'inspecting') {
      cancelActiveInspect()
      setPhase('idle')
      setError('')
    } else if (phase === 'ready' || phase === 'error') {
      setPhase('idle')
      setResult(null)
      setSelectedIds([])
      setExpandedCandidateId(null)
      setError('')
      setInstallError('')
      setInspectedUrl('')
    }
  }

  async function pasteFromClipboard() {
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
        setError(t('install.clipboardDenied'))
        return
      }
      const clipboardText = await navigator.clipboard.readText()
      if (!mountedRef.current) return
      const found = extractGitHubUrlFromText(clipboardText)
      if (!found) {
        setError(t('install.clipboardNoUrl'))
        return
      }
      setClipboardDetected(true)
      setUrl(found)
      void runInspect(found, { fromClipboard: true })
    } catch {
      if (mountedRef.current) setError(t('install.clipboardDenied'))
    }
  }

  function toggleCandidate(id) {
    if (installing) return
    setSelectedIds(previous => (previous.includes(id) ? previous.filter(item => item !== id) : [...previous, id]))
  }

  async function installSelected() {
    if (installing) return
    if (!result || selectedIds.length === 0) {
      setInstallError(t('install.noSelection'))
      return
    }
    setInstalling(true)
    setInstallError('')
    try {
      const data = await apiRequest('POST', '/install', {
        url: inspectedUrl || url.trim(),
        candidateIds: selectedIds,
        expectedCommit: result.source.commit,
        rootKey,
      })
      if (!mountedRef.current) return
      onInstalled(data)
    } catch (installRequestError) {
      if (!mountedRef.current) return
      setInstallError(installRequestError.message || t('install.error'))
      setInstalling(false)
    }
  }

  function requestClose() {
    if (installing) return
    cancelActiveInspect()
    onClose()
  }

  const selectedRoot = createRoots.find(root => root.key === rootKey) || null
  const ready = phase === 'ready' && result
  const skills = result?.skills || []
  const source = result?.source || null
  const sourceRef = source
    ? (source.refKind === 'commit' || !source.ref ? String(source.commit || '').slice(0, 8) : source.ref)
    : ''
  const rootCapability = selectedRoot
    ? (selectedRoot.dsh && selectedRoot.codex ? t('root.shared') : selectedRoot.dsh ? t('root.dshOnly') : t('root.codexOnly'))
    : ''

  return (
    <ModalLayer onClose={requestClose} className="sa-modal-wide" label={t('install.title')}>
      <div className="sa-modal-head">
        <div className="sa-modal-icon"><Icon name="download" size={18} /></div>
        <div className="sa-modal-headcopy">
          <h2 className="sa-modal-title">{t('install.title')}</h2>
          <p className="sa-modal-sub">{t('install.subtitle')}</p>
        </div>
        <button type="button" className="sa-iconbtn" onClick={requestClose} disabled={installing} title={t('common.close')} aria-label={t('common.close')}>
          <Icon name="x" size={16} />
        </button>
      </div>

      <div className="sa-modal-body">
        <div className="sa-field">
          <label className="sa-field-label" htmlFor="sa-install-url">
            <span>{t('install.urlLabel')}</span>
          </label>
          <div className="sa-install-url-row">
            <input
              id="sa-install-url"
              className="sa-input"
              type="text"
              inputMode="url"
              value={url}
              onChange={event => updateUrl(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Enter' && phase !== 'inspecting' && !installing) {
                  event.preventDefault()
                  void runInspect()
                }
              }}
              placeholder={t('install.urlPlaceholder')}
              autoComplete="off"
              spellCheck="false"
              disabled={installing}
              data-autofocus
            />
            <button type="button" className="sa-btn" onClick={() => { void pasteFromClipboard() }} disabled={installing || phase === 'inspecting'}>
              {t('install.clipboardButton')}
            </button>
            <button type="button" className="sa-btn sa-btn-primary" onClick={() => { void runInspect() }} disabled={installing || phase === 'inspecting' || !url.trim()}>
              {phase === 'inspecting' ? <span className="sa-spinner" /> : <Icon name="search" size={13} />}
              {t(ready ? 'install.reparse' : 'install.parse')}
            </button>
          </div>
          {clipboardDetected && phase === 'inspecting' && <div className="sa-install-detect"><Icon name="check" size={12} /> {t('install.clipboardDetected')}</div>}
        </div>

        {phase === 'inspecting' && (
          <div className="sa-install-loading" role="status">
            <span className="sa-spinner" />
            <div>
              <strong>{t('install.inspecting')}</strong>
              <div>{t('install.inspectingHint')}</div>
            </div>
          </div>
        )}
        {error && phase !== 'inspecting' && (
          <div className="sa-callout is-danger" role="alert">
            <Icon name="alert" size={14} />
            <span>{error}</span>
          </div>
        )}

        {ready && source && (
          <>
            <div className="sa-install-source">
              <div className="sa-install-source-icon"><Icon name="download" size={15} /></div>
              <div className="sa-install-source-main">
                <div className="sa-install-source-title">{source.repo}</div>
                <div className="sa-install-source-meta">
                  <span>{sourceRef}</span>
                  <span>{source.path || t('install.sourceRoot')}</span>
                  <span title={source.commit}>{t('install.commitShort', { commit: String(source.commit || '').slice(0, 8) })}</span>
                </div>
              </div>
            </div>
            <div className="sa-callout is-warn">
              <Icon name="shield" size={14} />
              <span>{t('install.trustWarning')}</span>
            </div>
            {result.truncated && (
              <div className="sa-callout is-warn">
                <Icon name="alert" size={14} />
                <span>{t('install.truncated', { count: skills.length })}</span>
              </div>
            )}
            <div>
              <h3 className="sa-section-label" style={{ marginBottom: 6 }}>
                {t('install.foundCount', { count: result.totalFound ?? skills.length })}
              </h3>
              <div className="sa-install-candidates" role="group">
                {skills.map((skill, index) => {
                  const selected = selectedIds.includes(skill.id)
                  const issues = installCandidateIssues(skill, t)
                  const disabled = !skill.installable
                  const expanded = expandedCandidateId === skill.id
                  const checkboxId = 'sa-install-candidate-' + index
                  const conflictPaths = skill.conflictPaths || []
                  const conflictMore = conflictPaths.length > 1 ? t('install.conflictMore', { count: conflictPaths.length - 1 }) : ''
                  return (
                    <div
                      className={'sa-candidate-wrap' + (selected ? ' is-selected' : '') + (disabled ? ' is-disabled' : '') + (expanded ? ' is-expanded' : '')}
                      key={skill.id}
                    >
                      <div className="sa-candidate">
                        <input
                          id={checkboxId}
                          type="checkbox"
                          checked={selected}
                          disabled={disabled || installing}
                          onChange={() => toggleCandidate(skill.id)}
                        />
                        <label className="sa-candidate-main" htmlFor={checkboxId}>
                          <span className="sa-candidate-top">
                            <strong>{skill.name}</strong>
                            {skill.version && <span className="sa-tag">v{String(skill.version).replace(/^v/i, '')}</span>}
                            <span className="sa-candidate-path" title={skill.manifestPath}>{skill.manifestPath}</span>
                          </span>
                          <span className="sa-candidate-desc">{skill.description || t('card.noDescription')}</span>
                          <span className="sa-candidate-meta">
                            {t('install.filesMeta', { files: skill.fileCount, size: formatInstallBytes(skill.totalBytes) })}
                            {skill.symlinksSkipped > 0 && ' · ' + t('install.symlinksSkipped', { count: skill.symlinksSkipped })}
                          </span>
                          {issues.length > 0 && (
                            <span className="sa-candidate-issues" title={(skill.errors || []).join(', ')}>
                              {issues.map(issue => <span className="sa-tag is-danger" key={issue}>{issue}</span>)}
                            </span>
                          )}
                          {skill.hasConflict && (
                            <span className="sa-candidate-conflict">
                              <span>{t('install.conflictPath', { path: conflictPaths[0] || '—', more: conflictMore })}</span>
                              <span>{t('install.conflictHint')}</span>
                            </span>
                          )}
                        </label>
                        <button
                          type="button"
                          className="sa-candidate-expand"
                          aria-expanded={expanded}
                          aria-label={t(expanded ? 'install.hideDetails' : 'install.details')}
                          title={t(expanded ? 'install.hideDetails' : 'install.details')}
                          disabled={installing}
                          onClick={() => setExpandedCandidateId(expanded ? null : skill.id)}
                        >
                          <Icon name="chevronDown" size={15} />
                        </button>
                      </div>
                      {expanded && (
                        <div className="sa-candidate-details">
                          <div className="sa-candidate-details-head">
                            {t('install.contentPreview')}{skill.skillMdTruncated ? ' · ' + t('install.excerpt') : ''}
                          </div>
                          <pre className="sa-candidate-skillmd">{skill.skillMdPreview || '—'}</pre>
                          <div className="sa-candidate-details-head">{t('install.fileManifest')}</div>
                          {(skill.files || []).length > 0 ? (
                            <ul className="sa-candidate-files">
                              {(skill.files || []).map(file => (
                                <li key={file.path}>
                                  <span>{file.path}</span>
                                  <span>{formatInstallBytes(file.size)}</span>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <span className="sa-candidate-meta">{t('install.noFiles')}</span>
                          )}
                          {skill.fileListTruncated && (
                            <div className="sa-candidate-meta">{t('install.fileListTruncated', { count: (skill.files || []).length })}</div>
                          )}
                          <div className="sa-candidate-risk">{t('install.scriptRisk')}</div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
              {skills.length === 0 && <p className="sa-empty-inline">{t('install.noInstallable')}</p>}
              {skills.length > 0 && !skills.some(skill => skill.installable) && (
                <p className="sa-empty-inline" style={{ marginTop: 6 }}>{t('install.noInstallable')}</p>
              )}
            </div>
            <div className="sa-form-grid">
              <div className="sa-field sa-field-wide">
                <label className="sa-field-label" htmlFor="sa-install-root">
                  <span>{t('install.chooseRoot')}</span>
                </label>
                <select
                  id="sa-install-root"
                  className="sa-input sa-form-select"
                  value={rootKey}
                  onChange={event => setRootKey(event.target.value)}
                  disabled={installing || createRoots.length === 0}
                >
                  {createRoots.map(root => (
                    <option key={root.key} value={root.key}>
                      {rootLabel(t, root.key)} · {root.dsh && root.codex ? t('root.shared') : root.dsh ? t('root.dshOnly') : t('root.codexOnly')}
                    </option>
                  ))}
                </select>
                {selectedRoot && (
                  <div className="sa-field-hint" style={{ display: 'block', marginTop: 4, whiteSpace: 'normal', overflowWrap: 'anywhere' }} title={selectedRoot.dir}>
                    {rootCapability} · {selectedRoot.dir}
                  </div>
                )}
                <div className="sa-field-hint" style={{ display: 'block', marginTop: 3, whiteSpace: 'normal' }}>{t('create.rootHint')}</div>
              </div>
            </div>
            {installError && <p className="sa-modal-error" role="alert">{installError}</p>}
          </>
        )}
      </div>

      <div className="sa-modal-foot">
        <button type="button" className="sa-btn" onClick={requestClose} disabled={installing}>{t('common.cancel')}</button>
        {ready && (
          <button
            type="button"
            className="sa-btn sa-btn-primary"
            onClick={() => { void installSelected() }}
            disabled={installing || selectedIds.length === 0 || createRoots.length === 0}
          >
            {installing ? <span className="sa-spinner" /> : <Icon name="download" size={14} />}
            {installing ? t('install.installing') : t('install.installButton', { count: selectedIds.length })}
          </button>
        )}
      </div>
    </ModalLayer>
  )
}
