import { useEffect, useState } from 'react'
import { cleanHubUrl, createClient, defaultHubUrl, publicCall, rememberHubUrl } from './api'
import { Icon, Logo } from './ui'

export default function Login({ onSignedIn, theme, toggleTheme, notice }) {
  const [hub, setHub] = useState(defaultHubUrl)
  const [f, setF] = useState({ email: '', password: '', remember: false })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(notice?.text || '')
  const [showServer, setShowServer] = useState(false)
  const [reach, setReach] = useState('checking')
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))

  // The free Render plan sleeps: keep checking for a minute while it wakes.
  useEffect(() => {
    let stop = false
    let timer
    const server = cleanHubUrl(hub)
    const check = (n) => publicCall(server, 'GET', '/auth/status').then(() => { if (!stop) setReach('ok') }, () => {
      if (stop) return
      setReach(n < 1 ? 'checking' : 'down')
      if (n < 12) timer = setTimeout(() => check(n + 1), 5000)
    })
    setReach('checking')
    timer = setTimeout(() => check(0), 250)
    return () => { stop = true; clearTimeout(timer) }
  }, [hub])

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    const server = cleanHubUrl(hub)
    try {
      const r = await publicCall(server, 'POST', '/auth/login', { email: f.email, password: f.password, remember: f.remember })
      rememberHubUrl(server)
      onSignedIn({ hub: server, token: r.token, user: r.user, permissions: r.permissions, remember: f.remember })
    } catch (err) {
      setError(err.status === 401 ? 'That email and password do not match a hub account.' : err.message)
    } finally { setBusy(false) }
  }

  return (
    <div className="login">
      <button className="icon-btn login-theme" onClick={toggleTheme} aria-label="Switch light or dark">{theme === 'dark' ? <Icon.sun /> : <Icon.moon />}</button>
      <div className="login-art" aria-hidden="true">
        <span className="mono">Nextup Robotics</span>
        <h1>Everything we own,<br /><span className="muted">counted.</span></h1>
        <ul>
          <li><Icon.monitor /><span>IT</span><em>CPUs, monitors, keyboards…</em></li>
          <li><Icon.bolt /><span>Electrical &amp; electronics</span><em>SMPS, drives, motors, relays…</em></li>
          <li><Icon.nut /><span>Mechanical, raw material, machinery</span><em>Bolts, bar stock, lathes…</em></li>
        </ul>
      </div>
      <form className="login-card" onSubmit={submit}>
        <div className="brand"><Logo /><div><b>Nextup</b><span className="mono">Inventory</span></div></div>
        <h2>Sign in</h2>
        <p className="muted">Use your Nextup hub account.</p>
        <label><span>Email</span><input type="email" value={f.email} onChange={set('email')} required autoComplete="username" autoFocus /></label>
        <label><span>Password</span><input type="password" value={f.password} onChange={set('password')} required autoComplete="current-password" /></label>
        <label className="check"><input type="checkbox" checked={f.remember} onChange={set('remember')} /><span>Remember me on this computer</span></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn primary wide" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <div className="server">
          <span className={`dot ${reach}`} />
          <span className="muted">{reach === 'ok' ? 'Hub is online' : reach === 'checking' ? 'Waking the hub…' : 'Hub not reachable'}</span>
          <button type="button" className="link" onClick={() => setShowServer((s) => !s)}>{showServer ? 'Hide' : 'Server'}</button>
        </div>
        {showServer && <label><span>Hub address</span><input value={hub} onChange={(e) => setHub(e.target.value)} placeholder="https://your-hub.onrender.com" /></label>}
      </form>
    </div>
  )
}

/** A new account signs in with a temporary password and picks its own first. */
export function ChangePassword({ session, onDone, onSignOut }) {
  const [f, setF] = useState({ current: '', password: '', again: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    if (f.password !== f.again) return setError('The two new passwords are not the same')
    setBusy(true); setError('')
    try {
      const api = createClient(session)
      await api.post('/auth/password', { current: f.current, password: f.password })
      const me = await api.get('/auth/me')
      onDone(me.user || { ...session.user, mustChangePassword: false })
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  return (
    <div className="login single">
      <form className="login-card" onSubmit={submit}>
        <div className="brand"><Logo /><div><b>Nextup</b><span className="mono">Inventory</span></div></div>
        <h2>Choose your password</h2>
        <p className="muted">You signed in with a temporary password. Pick your own to continue (at least 8 characters).</p>
        <label><span>Temporary password</span><input type="password" value={f.current} onChange={set('current')} required autoFocus /></label>
        <label><span>New password</span><input type="password" value={f.password} onChange={set('password')} required minLength={8} autoComplete="new-password" /></label>
        <label><span>New password again</span><input type="password" value={f.again} onChange={set('again')} required autoComplete="new-password" /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn primary wide" disabled={busy}>{busy ? 'Saving…' : 'Save and continue'}</button>
        <button type="button" className="link center" onClick={onSignOut}>Sign out</button>
      </form>
    </div>
  )
}
