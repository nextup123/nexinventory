import { useCallback, useEffect, useMemo, useState } from 'react'
import { HUB, REQUIRE_LOGIN, clearSession, createClient, loadSession, saveSession } from './api'
import { CAT_ICON, Icon, Logo, ToastHost } from './ui'
import Login, { ChangePassword } from './Login'
import Overview from './Overview'
import Inventory from './Inventory'

const ROLE = { founder: 'Founder', hr: 'HR', lead: 'Lead', employee: 'Employee', superuser: 'Admin' }
// Links from before 1.1 (three groups) still land somewhere sensible.
const OLD = { panel: 'electrical', robot: 'mechanical' }
const pageFromHash = () => { const p = window.location.hash.replace(/^#\/?/, ''); return OLD[p] || p || 'overview' }

function useTheme() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || 'light')
  const toggle = useCallback(() => setTheme((t) => {
    const n = t === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = n
    try { localStorage.setItem('nx-inv-theme', n) } catch { /* ignore */ }
    return n
  }), [])
  return [theme, toggle]
}

// Without sign-in everyone uses the app as "Inventory app", with every action.
const OPEN_SESSION = { hub: HUB, token: null, user: null, permissions: ['inventory.view', 'inventory.manage', 'inventory.delete', 'assets.manage'], open: true }

export default function App() {
  const [session, setSession] = useState(() => (REQUIRE_LOGIN ? loadSession() : OPEN_SESSION))
  const [theme, toggleTheme] = useTheme()
  const [notice, setNotice] = useState(null)
  const signOut = useCallback((why) => {
    clearSession(); setSession(null)
    if (why) setNotice({ text: why })
  }, [])
  const signedIn = (s) => { saveSession(s); setSession(s); setNotice(null) }

  return (
    <ToastHost>
      {!session ? <Login onSignedIn={signedIn} theme={theme} toggleTheme={toggleTheme} notice={notice} />
        : session.user?.mustChangePassword ? <ChangePassword session={session} onDone={(user) => signedIn({ ...session, user })} onSignOut={() => signOut()} />
          : <Shell session={session} signOut={signOut} theme={theme} toggleTheme={toggleTheme} />}
    </ToastHost>
  )
}

function Shell({ session, signOut, theme, toggleTheme }) {
  const api = useMemo(() => createClient(session, () => signOut('Your session ended. Please sign in again.')), [session, signOut])
  const [page, setPage] = useState(pageFromHash)
  const [meta, setMeta] = useState(null)
  const [summary, setSummary] = useState(null)
  const [error, setError] = useState('')
  const [perms, setPerms] = useState(session.permissions || [])
  // Roles can change on the hub: read what this account may do now.
  useEffect(() => { if (session.open) return; api.get('/auth/me').then((m) => { if (m.permissions) setPerms(m.permissions) }).catch(() => {}) }, [api])
  const can = { manage: perms.includes('inventory.manage'), del: perms.includes('inventory.delete'), view: perms.includes('inventory.view'), assign: perms.includes('assets.manage') }

  useEffect(() => {
    const h = () => setPage(pageFromHash())
    window.addEventListener('hashchange', h)
    return () => window.removeEventListener('hashchange', h)
  }, [])
  useEffect(() => { window.scrollTo(0, 0) }, [page])

  const loadSummary = useCallback(() => api.get('/inventory/summary').then((s) => setSummary(s.categories)).catch(() => {}), [api])
  // The free Render plan sleeps: keep trying for about a minute and a half while it wakes.
  const [waking, setWaking] = useState(false)
  useEffect(() => {
    let stop = false
    let timer
    const tryMeta = (n) => api.get('/inventory/meta').then((m) => { if (!stop) { setMeta(m); setWaking(false); loadSummary() } }, (e) => {
      if (stop) return
      if (e.status === 0 && n < 18) { setWaking(true); timer = setTimeout(() => tryMeta(n + 1), 5000); return }
      setError(e.status === 404 ? 'This hub does not have the inventory yet. Deploy nextup-hub-api 1.10.0 or newer on Render.'
        : e.status === 401 ? 'The hub asks for a sign-in. Set INVENTORY_OPEN=true on Render (or turn sign-in back on in this app).'
          : e.message)
    })
    tryMeta(0)
    return () => { stop = true; clearTimeout(timer) }
  }, [api, loadSummary])

  const go = (p) => { window.location.hash = `/${p}` }
  const cats = meta?.categories || []
  const count = (k) => summary?.find((s) => s.key === k)?.items
  const total = summary ? summary.reduce((a, c) => a + c.items, 0) : undefined
  const ALL = { key: 'all', label: 'Everything', short: 'Everything' }
  const pages = [ALL, ...cats]
  const nav = [{ key: 'overview', label: 'Home', icon: Icon.grid }, { key: 'all', label: 'Everything', icon: Icon.list, count: total }, ...cats.map((c) => ({ key: c.key, label: c.short, icon: CAT_ICON[c.key], count: count(c.key) }))]

  return (
    <div className="shell">
      <aside className="side">
        <div className="brand"><Logo /><div><b>Nextup</b><span className="mono">Inventory</span></div></div>
        <nav>
          {nav.map((n) => (
            <a key={n.key} href={`#/${n.key}`} className={page === n.key || (n.key === 'overview' && !pages.some((c) => c.key === page)) ? 'on' : ''} aria-current={page === n.key ? 'page' : undefined}>
              <n.icon /><span>{n.label}</span>{n.count != null && <em>{n.count}</em>}
            </a>
          ))}
        </nav>
        <div className="side-foot">
          {!session.open && <div className="me">
            <span className="avatar">{(session.user?.name || '?').slice(0, 1)}</span>
            <div><b>{session.user?.name}</b><span>{ROLE[session.user?.role] || session.user?.role}{!can.manage && ' · view only'}</span></div>
          </div>}
          <div className="side-actions">
            <button className="icon-btn" onClick={toggleTheme} aria-label="Switch light or dark" title="Light / dark">{theme === 'dark' ? <Icon.sun /> : <Icon.moon />}</button>
            {!session.open && <button className="icon-btn" onClick={() => signOut()} aria-label="Sign out" title="Sign out"><Icon.logout /></button>}
          </div>
        </div>
      </aside>

      <header className="topbar">
        <div className="brand"><Logo size={24} /><b>Inventory</b></div>
        <div className="side-actions">
          <button className="icon-btn" onClick={toggleTheme} aria-label="Switch light or dark">{theme === 'dark' ? <Icon.sun /> : <Icon.moon />}</button>
          {!session.open && <button className="icon-btn" onClick={() => signOut()} aria-label="Sign out"><Icon.logout /></button>}
        </div>
        <nav className="tabs">
          {nav.map((n) => <a key={n.key} href={`#/${n.key}`} className={page === n.key ? 'on' : ''}>{n.key === 'overview' ? 'Home' : pages.find((c) => c.key === n.key)?.short}</a>)}
        </nav>
      </header>

      <main className="main">
        {error ? <div className="empty big"><Icon.alert /><h3>Inventory is not available</h3><p className="muted">{error}</p></div>
          : !meta ? <div className="loading"><span className="spinner" />{waking ? 'Waking the hub on Render, this can take up to a minute…' : 'Loading…'}</div>
            : page === 'overview' || !pages.some((c) => c.key === page) ? <Overview api={api} meta={meta} summary={summary} go={go} reload={loadSummary} user={session.user} can={can} />
              : <Inventory key={page} api={api} meta={meta} category={pages.find((c) => c.key === page)} can={can} onChanged={loadSummary} />}
      </main>
    </div>
  )
}
