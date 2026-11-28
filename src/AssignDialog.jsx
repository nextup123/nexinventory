import { useEffect, useMemo, useState } from 'react'
import { Icon, Overlay, fmtNum, useToast } from './ui'

const TYPES = ['Panel', 'Robot arm', 'Computer', 'Joint', 'Gripper', 'Conveyor', 'Fixture', 'Cabinet', 'Sub-assembly', 'Other']

/**
 * Assign to a project: tick many things at once (CPU, mouse, monitor, servo drives, bolts…), say how many,
 * and they leave the store for the project in one go. Each piece gets its tag on the hub, and both the item's
 * history and the tag's history say "moved from the store to PRJ-…".
 */
export default function AssignDialog({ api, meta, category, onClose, onDone }) {
  const toast = useToast()
  const [items, setItems] = useState(null)
  const [projects, setProjects] = useState(null)
  const [pid, setPid] = useState('')
  const [inside, setInside] = useState('')
  const [asm, setAsm] = useState({ name: '', assemblyType: 'Computer' })
  const [sel, setSel] = useState(() => new Map())
  const [q, setQ] = useState('')
  const [cat, setCat] = useState(category?.key || '')
  const [picked, setPicked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    api.get('/inventory', { sort: 'name' }).then((r) => setItems(r.items), (e) => setError(e.message))
    api.get('/inventory/projects').then((r) => { setProjects(r.projects); if (r.projects.length === 1) setPid(r.projects[0]._id) },
      (e) => setError(e.status === 404 ? 'This hub cannot assign yet: deploy nextup-hub-api 1.12 or newer on Render.' : e.message))
  }, [api])
  const cats = meta.categories
  const short = Object.fromEntries(cats.map((c) => [c.key, c.short]))
  const project = projects?.find((p) => p._id === pid)
  const byId = useMemo(() => new Map((items || []).map((i) => [i._id, i])), [items])
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const shown = (items || []).filter((d) => (picked ? sel.has(d._id) : (!cat || d.category === cat) && words.every((w) => [d.ref, d.name, d.type, d.make, d.model, d.location].join(' ').toLowerCase().includes(w))))
  const toggle = (d) => setSel((m) => { const n = new Map(m); if (n.has(d._id)) n.delete(d._id); else n.set(d._id, '1'); return n })
  const setQty = (id, v) => setSel((m) => new Map(m).set(id, v))
  const lines = [...sel].map(([id, v]) => ({ item: byId.get(id), n: Number(v) })).filter((l) => l.item)
  const bad = lines.find((l) => !Number.isInteger(l.n) || l.n < 1 || l.n > l.item.quantity)
  const pieces = lines.reduce((a, l) => a + (l.n > 0 ? l.n : 0), 0)
  const newAsm = inside === 'new'
  const ready = project && lines.length && !bad && (!newAsm || asm.name.trim())

  const save = async () => {
    setBusy(true); setError('')
    try {
      const r = await api.post('/assets/assign', {
        projectId: pid, parentId: inside && !newAsm ? inside : undefined, assembly: newAsm ? asm : undefined,
        items: lines.map((l) => ({ itemId: l.item._id, quantity: l.n })),
      })
      toast(`${r.pieces} ${r.pieces === 1 ? 'piece' : 'pieces'} moved to ${r.project.ref}${r.parent ? ` › ${r.parent.name}` : ''}`)
      onDone()
      onClose()
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  return (
    <Overlay kind="dialog wide" onClose={onClose} label="Assign to a project">
      <div className="dialog-head">
        <div><span className="mono muted">From the store</span><h2>Assign to a project</h2></div>
        <button className="icon-btn" onClick={onClose} aria-label="Close"><Icon.close /></button>
      </div>
      <div className="dialog-body form as">
        <div className="as-where">
          <label><span>Project</span>
            <select value={pid} onChange={(e) => { setPid(e.target.value); setInside('') }}>
              <option value="">{projects ? (projects.length ? 'Choose a project…' : 'No projects on the hub yet') : 'Loading…'}</option>
              {(projects || []).map((p) => <option key={p._id} value={p._id}>{p.ref} · {p.name}{p.clientName ? ` (${p.clientName})` : ''}</option>)}
            </select>
          </label>
          <label><span>Put it in</span>
            <select value={inside} onChange={(e) => setInside(e.target.value)} disabled={!project}>
              <option value="">The project itself</option>
              {(project?.assemblies || []).map((a) => <option key={a._id} value={a._id}>{a.name} ({a.tag})</option>)}
              <option value="new">A new component…</option>
            </select>
          </label>
          {newAsm && (
            <div className="as-new">
              <select value={asm.assemblyType} onChange={(e) => setAsm((x) => ({ assemblyType: e.target.value, name: !x.name || TYPES.includes(x.name) ? e.target.value : x.name }))} aria-label="Component type">{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
              <input value={asm.name} onChange={(e) => setAsm({ ...asm, name: e.target.value })} placeholder="Name, e.g. Main panel" aria-label="Component name" />
            </div>
          )}
        </div>

        <div className="as-box">
          <div className="as-tools">
            <div className="search"><Icon.search /><input value={q} onChange={(e) => { setQ(e.target.value); setPicked(false) }} placeholder="Search the store" aria-label="Search the store" /></div>
            <div className="chips">
              <button className={!picked && !cat ? 'on' : ''} onClick={() => { setCat(''); setPicked(false) }}>All</button>
              {cats.map((c) => <button key={c.key} className={!picked && cat === c.key ? 'on' : ''} onClick={() => { setCat(c.key); setPicked(false) }}>{c.short}</button>)}
              <button className={picked ? 'on' : ''} onClick={() => setPicked(true)} disabled={!sel.size}>Picked <em>{sel.size}</em></button>
            </div>
          </div>
          <div className="as-list">
            {!items ? <div className="loading"><span className="spinner" />Loading…</div> : !shown.length ? <p className="muted as-empty">{picked ? 'Nothing picked yet.' : 'Nothing matches.'}</p> : shown.map((d) => {
              const on = sel.has(d._id)
              const v = sel.get(d._id)
              return (
                <div key={d._id} className={`as-row${on ? ' on' : ''}${!d.quantity ? ' none' : ''}`}>
                  <label className="as-check">
                    <input type="checkbox" checked={on} onChange={() => toggle(d)} disabled={!d.quantity && !on} />
                    <span><b>{d.name}</b><small>{[short[d.category], [d.make, d.model].filter(Boolean).join(' ')].filter(Boolean).join(' · ')}</small></span>
                  </label>
                  <span className="as-have">{fmtNum(d.quantity)} {d.unit}</span>
                  {on ? (
                    <span className={`as-qty${Number(v) > d.quantity ? ' bad' : ''}`}>
                      <button onClick={() => setQty(d._id, String(Math.max(1, (Number(v) || 1) - 1)))} aria-label="One less"><Icon.minus /></button>
                      <input type="number" min="1" max={d.quantity} value={v} onChange={(e) => setQty(d._id, e.target.value)} aria-label={`How many ${d.name}`} />
                      <button onClick={() => setQty(d._id, String(Math.min(d.quantity, (Number(v) || 0) + 1)))} aria-label="One more"><Icon.plus /></button>
                    </span>
                  ) : <span />}
                </div>
              )
            })}
          </div>
        </div>

        {error && <p className="form-error">{error}</p>}
        <div className="as-foot">
          <span className="muted">
            {!lines.length ? 'Tick what this project uses.' : bad ? <span className="bad-text">{bad.item.name}: only {bad.item.quantity} in the store.</span>
              : <>{lines.length} {lines.length === 1 ? 'item' : 'items'}, {pieces} {pieces === 1 ? 'piece' : 'pieces'}{project ? <> → <b>{project.ref}</b></> : ''}</>}
          </span>
          <button className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={!ready || busy} onClick={save}>{busy ? 'Assigning…' : 'Assign'}</button>
        </div>
      </div>
    </Overlay>
  )
}
