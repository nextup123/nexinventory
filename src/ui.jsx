import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'

const svg = (d, extra) => (p) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>{d}{extra}</svg>
)
export const Icon = {
  grid: svg(<><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></>),
  monitor: svg(<><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></>),
  panel: svg(<><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 7h8M8 11h3M13 11h3M8 15h8" /></>),
  robot: svg(<><path d="M6 20h8" /><path d="M10 20v-4l-3-5 4-4 5 3" /><circle cx="16.5" cy="10" r="1.6" /><path d="M18 11.5l2 2.5" /><circle cx="7" cy="11" r="1.2" /></>),
  plus: svg(<path d="M12 5v14M5 12h14" />),
  list: svg(<><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" /><circle cx="4.5" cy="12" r="1" /><circle cx="4.5" cy="18" r="1" /></>),
  send: svg(<><path d="M4 12h13M12 6l6 6-6 6" /><path d="M20 5v14" /></>),
  minus: svg(<path d="M5 12h14" />),
  search: svg(<><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4-4" /></>),
  upload: svg(<><path d="M12 15V4M7.5 8.5L12 4l4.5 4.5" /><path d="M4 15v3a2 2 0 002 2h12a2 2 0 002-2v-3" /></>),
  download: svg(<><path d="M12 4v11M7.5 10.5L12 15l4.5-4.5" /><path d="M4 15v3a2 2 0 002 2h12a2 2 0 002-2v-3" /></>),
  edit: svg(<><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" /></>),
  trash: svg(<><path d="M4 7h16M10 11v6M14 11v6" /><path d="M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4h6v3" /></>),
  close: svg(<path d="M6 6l12 12M18 6L6 18" />),
  sun: svg(<><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>),
  moon: svg(<path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z" />),
  logout: svg(<><path d="M15 4h3a2 2 0 012 2v12a2 2 0 01-2 2h-3" /><path d="M10 16l-4-4 4-4M6 12h10" /></>),
  file: svg(<><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" /><path d="M14 3v5h5" /></>),
  sheet: svg(<><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M4 9h16M4 15h16M10 3v18" /></>),
  alert: svg(<><path d="M12 9v4M12 17h.01" /><path d="M10.3 4.2L2.8 17a2 2 0 001.7 3h15a2 2 0 001.7-3L13.7 4.2a2 2 0 00-3.4 0z" /></>),
  check: svg(<path d="M5 12.5l4.5 4.5L19 7.5" />),
  chevron: svg(<path d="M9 6l6 6-6 6" />),
  refresh: svg(<><path d="M20 11a8 8 0 10-2.3 5.7" /><path d="M20 5v6h-6" /></>),
  history: svg(<><path d="M3 12a9 9 0 103-6.7L3 8" /><path d="M3 3v5h5M12 7v5l3 2" /></>),
}
Icon.bolt = svg(<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z" />)
Icon.layers = svg(<><path d="M12 4l8 4-8 4-8-4z" /><path d="M4 12l8 4 8-4M4 16l8 4 8-4" /></>)
Icon.nut = svg(<><path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z" /><circle cx="12" cy="12" r="3.2" /></>)
Icon.factory = svg(<><path d="M3 20V10l5 3v-3l5 3v-3l5 3V5h3v15z" /><path d="M7 17h2M12 17h2" /></>)
Icon.more = svg(<><circle cx="6" cy="12" r="1.2" /><circle cx="12" cy="12" r="1.2" /><circle cx="18" cy="12" r="1.2" /></>)
Icon.tag = svg(<><path d="M3 12V4h8l10 10-8 8z" /><circle cx="7.5" cy="8.5" r="1.3" /></>)
export const CAT_ICON = new Proxy({ it: Icon.monitor, electrical: Icon.bolt, raw_material: Icon.layers, mechanical: Icon.nut, machinery: Icon.factory }, { get: (o, k) => o[k] || Icon.grid })

export function Logo({ size = 28 }) {
  return <img src="./mark.svg" alt="" width={size} height={size} className="logo" />
}

// ── Toasts ──────────────────────────────────────────────────
const ToastCtx = createContext(() => {})
export const useToast = () => useContext(ToastCtx)
export function ToastHost({ children }) {
  const [list, setList] = useState([])
  const push = useCallback((text, kind = 'ok') => {
    const id = Math.random()
    setList((l) => [...l, { id, text, kind }])
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), kind === 'error' ? 6000 : 3200)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {list.map((t) => <div key={t.id} className={`toast ${t.kind}`}>{t.kind === 'error' ? <Icon.alert /> : <Icon.check />}<span>{t.text}</span></div>)}
      </div>
    </ToastCtx.Provider>
  )
}

// ── Overlay: a side drawer, or a centred dialog ─────────────
export function Overlay({ onClose, children, kind = 'drawer', label }) {
  const ref = useRef(null)
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    const prev = document.activeElement
    ref.current?.querySelector('input, select, textarea, button')?.focus()
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = ''; prev?.focus?.() }
  }, [onClose])
  return (
    <div className={`overlay ${kind}`} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="overlay-box" ref={ref} role="dialog" aria-modal="true" aria-label={label}>{children}</div>
    </div>
  )
}

export function Confirm({ title, text, action = 'Delete', onConfirm, onClose, busy }) {
  return (
    <Overlay kind="dialog" onClose={onClose} label={title}>
      <div className="dialog-body">
        <h3>{title}</h3>
        <p className="muted">{text}</p>
        <div className="row-end">
          <button className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn danger" onClick={onConfirm} disabled={busy}>{busy ? 'Working…' : action}</button>
        </div>
      </div>
    </Overlay>
  )
}

export function Menu({ label, icon: I, children, align = 'right', plain, iconOnly }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return undefined
    const h = (e) => { if (!ref.current?.contains(e.target)) setOpen(false) }
    const k = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', h); window.addEventListener('keydown', k)
    return () => { document.removeEventListener('mousedown', h); window.removeEventListener('keydown', k) }
  }, [open])
  return (
    <div className="menu" ref={ref}>
      <button className={plain ? 'link' : iconOnly ? 'icon-btn' : 'btn ghost'} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" aria-label={iconOnly ? label : undefined} title={iconOnly ? label : undefined}>{I && <I />}{!iconOnly && <span>{label}</span>}</button>
      {open && <div className={`menu-list ${align}`} role="menu" onClick={() => setOpen(false)}>{children}</div>}
    </div>
  )
}

export const CONDITION_TONE = { new: 'blue', working: 'green', needs_repair: 'amber', faulty: 'red', scrapped: 'grey' }
export function Condition({ value, labels }) {
  if (!value) return <span className="faint">–</span>
  return <span className={`tag ${CONDITION_TONE[value] || 'grey'}`}><i />{labels[value] || value}</span>
}

export const fmtNum = (n) => (n == null ? '–' : Number(n).toLocaleString('en-IN'))
export const fmtMoney = (n) => (n == null || n === '' ? '–' : `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`)
export function fmtWhen(d) {
  if (!d) return ''
  const x = new Date(d)
  const mins = Math.round((Date.now() - x) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  if (mins < 60 * 24) return `${Math.round(mins / 60)} h ago`
  return x.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: x.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })
}
