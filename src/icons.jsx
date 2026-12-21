import React from 'react'

/** A compact, currentColor line-icon set used throughout the panel. */
export function Icon({ name, size = 16, strokeWidth = 1.7, className = '' }) {
  const props = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    className: 'sa-icon ' + className,
    'aria-hidden': 'true',
    focusable: 'false',
  }
  switch (name) {
    case 'search':
      return <svg {...props}><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
    case 'plus':
      return <svg {...props}><path d="M12 5v14M5 12h14" /></svg>
    case 'download':
      return <svg {...props}><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14" /></svg>
    case 'refresh':
      return <svg {...props}><path d="M20 7v5h-5" /><path d="M18.3 15.7A7.5 7.5 0 1 1 19 8.5L20 12" /></svg>
    case 'sparkles':
      return <svg {...props}><path d="M11 3.5c.7 4.2 2.3 5.8 6.5 6.5-4.2.7-5.8 2.3-6.5 6.5-.7-4.2-2.3-5.8-6.5-6.5 4.2-.7 5.8-2.3 6.5-6.5Z" /><path d="M19 15.5c.3 1.8 1 2.5 2.8 2.8-1.8.3-2.5 1-2.8 2.8-.3-1.8-1-2.5-2.8-2.8 1.8-.3 2.5-1 2.8-2.8Z" /></svg>
    case 'trash':
      return <svg {...props}><path d="M4 7h16M9 7V4.5h6V7M6.5 7l.8 12h9.4l.8-12M10 11v4.5M14 11v4.5" /></svg>
    case 'x':
      return <svg {...props}><path d="m6 6 12 12M18 6 6 18" /></svg>
    case 'check':
      return <svg {...props}><path d="m5 12.5 4.5 4.5L19 7" /></svg>
    case 'lock':
      return <svg {...props}><rect x="5.5" y="10.5" width="13" height="10" rx="2" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5M12 14.5v2.5" /></svg>
    case 'send':
      return <svg {...props}><path d="M12 19V5M6.5 10.5 12 5l5.5 5.5" /></svg>
    case 'stop':
      return <svg {...props}><rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor" stroke="none" /></svg>
    case 'chevronDown':
      return <svg {...props}><path d="m6 9 6 6 6-6" /></svg>
    case 'chevronRight':
      return <svg {...props}><path d="m9 6 6 6-6 6" /></svg>
    case 'folder':
      return <svg {...props}><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z" /></svg>
    case 'file':
      return <svg {...props}><path d="M6 3.5h7l4.5 4.5v12.5H6Z" /><path d="M13 3.5V8h4.5M9 12h6M9 15.5h6" /></svg>
    case 'fileCode':
      return <svg {...props}><path d="M6 3.5h7l4.5 4.5v12.5H6Z" /><path d="M13 3.5V8h4.5M10 12l-2 2 2 2M14 12l2 2-2 2" /></svg>
    case 'target':
      return <svg {...props}><circle cx="12" cy="12" r="7.5" /><circle cx="12" cy="12" r="2.5" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" /></svg>
    case 'cloud':
      return <svg {...props}><path d="M7.5 18.5h9.2a4 4 0 0 0 .7-7.94A6 6 0 0 0 5.7 9.3a4.7 4.7 0 0 0 1.8 9.2Z" /></svg>
    case 'cloudCheck':
      return <svg {...props}><path d="M7.5 18.5h8.5a4 4 0 0 0 .9-7.9A6 6 0 0 0 5.7 9.3a4.7 4.7 0 0 0 1.8 9.2Z" /><path d="m9 13.2 2.1 2.1 3.9-4.1" /></svg>
    case 'branch':
      return <svg {...props}><circle cx="6" cy="5" r="2" /><circle cx="6" cy="19" r="2" /><circle cx="18" cy="8" r="2" /><path d="M6 7v10M6 15c0-3.5 2.5-5 6-5h4" /></svg>
    case 'tag':
      return <svg {...props}><path d="M3.5 12.2V4.5h7.7l9.3 9.3-7.7 7.7Z" /><circle cx="7.7" cy="8.4" r="1.2" /></svg>
    case 'location':
      return <svg {...props}><path d="M12 21s6.5-5.5 6.5-11a6.5 6.5 0 1 0-13 0C5.5 15.5 12 21 12 21Z" /><circle cx="12" cy="10" r="2.3" /></svg>
    case 'alert':
      return <svg {...props}><path d="M12 3.8 21 19.5H3Z" /><path d="M12 9.5v4.3M12 16.7v.3" /></svg>
    case 'info':
      return <svg {...props}><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5.2M12 7.7v.4" /></svg>
    case 'edit':
      return <svg {...props}><path d="m4.5 19.5 4.2-1 9.9-9.9-3.2-3.2-9.9 9.9ZM13.8 7l3.2 3.2" /></svg>
    case 'book':
      return <svg {...props}><path d="M4 5.2c2.6-.7 5.2-.3 8 1.2 2.8-1.5 5.4-1.9 8-1.2v13c-2.6-.7-5.2-.3-8 1.2-2.8-1.5-5.4-1.9-8-1.2Z" /><path d="M12 6.4v13" /></svg>
    case 'shield':
      return <svg {...props}><path d="M12 3.5 19.5 6v5.4c0 4.3-3 7.5-7.5 9.1-4.5-1.6-7.5-4.8-7.5-9.1V6Z" /><path d="m9 11.8 2.1 2.1 4-4.2" /></svg>
    case 'map':
      return <svg {...props}><circle cx="12" cy="5" r="2.2" /><circle cx="5" cy="18" r="2.2" /><circle cx="19" cy="18" r="2.2" /><path d="M12 7.2v4.3M10.2 12.5 6.7 16M13.8 12.5l3.5 3.5" /></svg>
    case 'codex':
      return <svg {...props}><rect x="3.5" y="4.5" width="17" height="15" rx="3" /><path d="m8 9 3 3-3 3M13 15h3" /></svg>
    case 'sliders':
      return <svg {...props}><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></svg>
    case 'arrowUpRight':
      return <svg {...props}><path d="M7 17 17 7M9 7h8v8" /></svg>
    default:
      return <svg {...props}><circle cx="12" cy="12" r="8.5" /></svg>
  }
}

/** Original Skill Atlas sidebar mark: one Skill on a purpose map. */
export function AtlasIcon({ size = 20, active = false }) {
  const width = active ? 2.05 : 1.75
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true" focusable="false">
      <path
        d="M12 21.4C11.2 17.8 9.8 14.6 8.7 11.6M13.7 22.4C15.2 17.6 17.8 13 20.4 10.4M14.7 26.3C17.5 23.9 22 21.5 26.8 20.3"
        stroke="currentColor"
        strokeWidth={width}
        strokeLinecap="round"
        opacity="0.72"
      />
      <rect x="6.2" y="21.5" width="9" height="9" rx="3" fill="currentColor" />
      <circle cx="8.4" cy="8.4" r="3.2" fill="currentColor" opacity="0.9" />
      <circle cx="22.1" cy="8.0" r="3.0" fill="currentColor" opacity="0.76" />
      <circle cx="29.6" cy="19.4" r="2.7" fill="currentColor" opacity="0.58" />
    </svg>
  )
}
