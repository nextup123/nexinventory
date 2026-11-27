// Talks to the Nextup hub (nextup-hub-api). Signs in with the same accounts as the hub dashboard;
// the session is kept for this tab, or on this computer with "Remember me".

const STORE = 'nx-inv-session'
const HUB_KEY = 'nx-inv-hub'

export function cleanHubUrl(u) {
  const v = String(u || '').trim().replace(/^["']|["']$/g, '').replace(/\/+$/, '').replace(/\/api\/v1$/, '').replace(/\/+$/, '')
  if (!v || /^https?:\/\//i.test(v)) return v
  return (/^(localhost|127\.|192\.168\.|10\.)/.test(v) ? 'http://' : 'https://') + v
}
// The Nextup hub on Render. VITE_HUB_URL (in .env.local) overrides it, e.g. a hub on your own computer.
export const HUB = cleanHubUrl(import.meta.env.VITE_HUB_URL) || 'https://nexhub-x2s6.onrender.com'
// Sign-in is off for now: the hub's inventory is open (INVENTORY_OPEN on the server).
// To turn logins back on: VITE_REQUIRE_LOGIN=true here, and INVENTORY_OPEN=false on Render.
export const REQUIRE_LOGIN = /^(1|true|yes)$/i.test(import.meta.env.VITE_REQUIRE_LOGIN || '')
const FROM_BUILD = HUB
export function defaultHubUrl() {
  try { const s = localStorage.getItem(HUB_KEY); if (s) return s } catch { /* private mode */ }
  return FROM_BUILD
}
export function rememberHubUrl(url) { try { localStorage.setItem(HUB_KEY, cleanHubUrl(url)) } catch { /* ignore */ } }

export function loadSession() {
  try { const raw = sessionStorage.getItem(STORE) || localStorage.getItem(STORE); return raw ? JSON.parse(raw) : null } catch { return null }
}
export function saveSession(s) {
  try {
    const raw = JSON.stringify(s)
    sessionStorage.setItem(STORE, raw)
    if (s.remember) localStorage.setItem(STORE, raw); else localStorage.removeItem(STORE)
  } catch { /* memory only */ }
}
export function clearSession() { try { sessionStorage.removeItem(STORE); localStorage.removeItem(STORE) } catch { /* ignore */ } }

export class ApiError extends Error {
  constructor(message, status, data) { super(message); this.status = status; this.data = data }
}
export const qs = (o = {}) => {
  const p = new URLSearchParams()
  Object.entries(o).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '' && v !== false) p.set(k, v) })
  const s = p.toString()
  return s ? `?${s}` : ''
}
const UNREACHABLE = 'Cannot reach the hub. On the free Render plan it may be waking up: try again in a minute.'

export async function publicCall(hub, method, path, body) {
  let res
  try {
    res = await fetch(`${hub}/api/v1${path}`, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined })
  } catch { throw new ApiError(UNREACHABLE, 0) }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(data.error || `The hub answered ${res.status}`, res.status, data)
  return data
}

export function createClient({ hub, token }, onSignedOut) {
  const base = `${hub}/api/v1`
  async function raw(method, path, body) {
    let res
    try {
      res = await fetch(base + path, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined })
    } catch { throw new ApiError(UNREACHABLE, 0) }
    if (res.status === 401 && onSignedOut && token) onSignedOut()
    return res
  }
  async function call(method, path, body) {
    const res = await raw(method, path, body)
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new ApiError(data.error || `The hub answered ${res.status}`, res.status, data)
    return data
  }
  /** Downloads a file the hub makes (PDF, Excel, CSV template) and saves it. */
  async function download(path, fallbackName) {
    const res = await raw('GET', path)
    if (!res.ok) { const d = await res.json().catch(() => ({})); throw new ApiError(d.error || `The hub answered ${res.status}`, res.status) }
    const name = (res.headers.get('content-disposition') || '').match(/filename="([^"]+)"/)?.[1] || fallbackName
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = name
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
    return name
  }
  return {
    get: (path, query) => call('GET', path + qs(query)),
    post: (path, body) => call('POST', path, body || {}),
    patch: (path, body) => call('PATCH', path, body),
    del: (path) => call('DELETE', path),
    download,
  }
}
