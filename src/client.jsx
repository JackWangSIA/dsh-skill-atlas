import React, { useEffect, useState } from 'react'
import { SkillAtlasApp } from './app.jsx'
import { AtlasIcon } from './icons.jsx'
import { CSS } from './styles.js'
import { ZH, EN, translate } from './i18n.js'

export const name = 'skill-atlas'
export const inject = ['slots']

const PANEL_ID = 'skill-atlas'
const STYLE_ATTR = 'data-dsh-skill-atlas-styles'
const LOCALE_NS = 'skillAtlas'

function installStyles() {
  const existing = document.querySelector('style[' + STYLE_ATTR + ']')
  if (existing) return () => {}
  const style = document.createElement('style')
  style.setAttribute(STYLE_ATTR, '')
  style.textContent = CSS
  document.head.appendChild(style)
  return () => style.remove()
}

function localeServiceOf(ctx) {
  try {
    return typeof ctx.get === 'function' ? ctx.get('locale') : ctx.locale
  } catch {
    return null
  }
}

/** Locale-driven translation with a deterministic fallback when the locale service is absent. */
function message(ctx, key, params) {
  const locale = localeServiceOf(ctx)
  if (locale && typeof locale.bind === 'function') {
    try {
      const translateNow = locale.bind(LOCALE_NS)
      const value = translateNow(key, params)
      if (value !== key || ZH[key] === undefined) return value
    } catch {}
  }
  let language = ''
  try {
    const snapshot = locale && typeof locale.getLocale === 'function' ? locale.getLocale() : null
    language = snapshot?.active || snapshot?.locale || ''
  } catch {}
  if (!language) {
    try {
      language = typeof navigator !== 'undefined' ? navigator.language : 'zh'
    } catch {
      language = 'zh'
    }
  }
  return translate(String(language).toLowerCase().startsWith('zh') ? ZH : EN, key, params)
}

function PanelIcon({ size, active }) {
  return <AtlasIcon size={typeof size === 'number' ? size : 18} active={active === true} />
}

export function apply(ctx) {
  ctx.effect(installStyles, 'skill-atlas: styles')

  const locale = localeServiceOf(ctx)
  if (locale && typeof locale.register === 'function') {
    ctx.effect(() => {
      let dispose = null
      try {
        dispose = locale.register(LOCALE_NS, { zh: ZH, en: EN })
      } catch (firstError) {
        try {
          const disposeZh = locale.register(LOCALE_NS, 'zh', ZH)
          const disposeEn = locale.register(LOCALE_NS, 'en', EN)
          dispose = () => {
            if (typeof disposeZh === 'function') disposeZh()
            if (typeof disposeEn === 'function') disposeEn()
          }
        } catch (secondError) {
          console.warn('[skill-atlas] could not register locale dictionaries', secondError)
        }
      }
      return () => {
        if (typeof dispose === 'function') dispose()
      }
    }, 'skill-atlas: locale')
  }

  // The connected page's locale store is a snapshot service. Forcing one
  // render on a locale revision makes every `t(...)` in the panel re-evaluate.
  function SkillAtlasPanel() {
    const [, setLocaleTick] = useState(0)
    useEffect(() => {
      const activeLocale = localeServiceOf(ctx)
      if (!activeLocale || typeof activeLocale.subscribe !== 'function') return undefined
      return activeLocale.subscribe(() => setLocaleTick(value => value + 1))
    }, [])
    const t = (key, params) => message(ctx, key, params)
    return <SkillAtlasApp ctx={ctx} t={t} />
  }

  ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
    name: 'sidebar.panellist',
    id: PANEL_ID,
    order: 25,
    label: () => message(ctx, 'app.title'),
  }, PanelIcon))

  ctx.slots.inject('main', () => ctx.slots.register({
    name: 'main',
    key: PANEL_ID,
  }, SkillAtlasPanel))

  console.log('[skill-atlas] client ready')
}
