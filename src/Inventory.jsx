import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CAT_ICON, Condition, Confirm, Icon, Menu, fmtNum, useToast } from './ui'
import ItemDrawer from './ItemDrawer'
import ImportDialog from './ImportDialog'
import AssignDialog from './AssignDialog'
import { qs } from './api'

// Only worth a word when something is off: new and working items show nothing.
const NOTEWORTHY = new Set(['needs_repair', 'faulty', 'scrapped'])

export default function Inventory({ api, meta, category, can, onChanged }) {
  const toast = useToast()
  const all = category.key === 'all'
  const cat = all ? '' : category.key
  const I = all ? Icon.list : CAT_ICON[cat]
  const short = useMemo(() => Object.fromEntries(meta.categories.map((c) => [c.key, c.short])), [meta])
  const condLabels = useMemo(() => Object.fromEntries(meta.conditions.map((c) => [c.key, c.label])), [meta])
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [type, setType] = useState('')
  const [lowOnly, setLowOnly] = useState(false)
  const [open, setOpen] = useState(null) // null | 'new' | item
  const [importing, setImporting] = useState(false)
  const [assigning, setAssigning] = useState(false)
  const [confirm, setConfirm] = useState(null)
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState({})
  const searchRef = useRef(null)

  const load = useCallback(() => {
    setError('')
    return api.get('/inventory', { category: cat || undefined, sort: 'name' }).then((r) => setItems(r.items), (e) => setError(e.message))
  }, [api, cat])
  useEffect(() => { load() }, [load])
  const changed = () => { load(); onChanged() }

  useEffect(() => {
    const k = (e) => {
      if (e.target.closest('input, textarea, select, [role=dialog]')) return
      if (e.key === '/') { e.preventDefault(); searchRef.current?.focus() }
      if (e.key === 'n' && can.manage && !all) { e.preventDefault(); setOpen('new') }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [can.manage, all])

  const shown = useMemo(() => {
    if (!items) return []
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    return items.filter((d) => {
      if (type && d.type !== type) return false
      if (lowOnly && !d.low) return false
      if (!words.length) return true
      const hay = [d.ref, d.name, d.type, d.make, d.model, d.specs, d.location, d.assignedTo, d.serials, d.supplier, d.notes].join(' ').toLowerCase()
      return words.every((w) => hay.includes(w))
    })
  }, [items, q, type, lowOnly])
  const types = useMemo(() => {
    const m = new Map()
    ;(items || []).forEach((d) => { if (d.type) m.set(d.type, (m.get(d.type) || 0) + 1) })
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8)
  }, [items])
  const lowCount = (items || []).filter((d) => d.low).length

  const adjust = async (d, delta) => {
    if (d.quantity + delta < 0) return
    setPending((p) => ({ ...p, [d._id]: true }))
    setItems((list) => list.map((x) => (x._id === d._id ? { ...x, quantity: x.quantity + delta } : x)))
    try {
      const r = await api.post(`/inventory/${d._id}/adjust`, { delta })
      setItems((list) => list.map((x) => (x._id === d._id ? r.item : x)))
      onChanged()
    } catch (e) { toast(e.message, 'error'); load() } finally { setPending((p) => { const n = { ...p }; delete n[d._id]; return n }) }
  }
  const exportAs = async (ext) => {
    try {
      const name = await api.download(`/inventory/export.${ext}${qs({ category: cat || undefined, q, type, low: lowOnly ? 1 : '' })}`, `inventory.${ext}`)
      toast(`Saved ${name}`)
    } catch (e) { toast(e.message, 'error') }
  }
  const remove = async () => {
    setBusy(true)
    try { await api.del(`/inventory/${confirm._id}`); toast('Deleted'); setConfirm(null); setOpen(null); changed() } catch (e) { toast(e.message, 'error') } finally { setBusy(false) }
  }

  return (
    <div className="page calm">
      <div className="cat-head">
        <span className="tile-icon"><I /></span>
        <div className="cat-title">
          <h1>{category.label}</h1>
          <p className="muted">{items ? (items.length ? `${items.length} ${items.length === 1 ? 'item' : 'items'}${all ? ' in every group' : ''}` : 'Nothing here yet') : 'Loading…'}</p>
        </div>
        <div className="cat-actions">
          {can.assign && items && items.length > 0 && <button className="btn ghost" onClick={() => setAssigning(true)}><Icon.send /><span>Assign to project</span></button>}
          {can.manage && !all && <button className="btn primary" onClick={() => setOpen('new')}><Icon.plus /><span>Add</span></button>}
          <Menu label="More" icon={Icon.more} iconOnly>
            {can.manage && !all && <button role="menuitem" onClick={() => setImporting(true)}><Icon.upload /><span>Import a CSV<em>Many items at once</em></span></button>}
            <button role="menuitem" onClick={() => exportAs('pdf')}><Icon.file /><span>Download PDF<em>What is on screen, ready to print</em></span></button>
            <button role="menuitem" onClick={() => exportAs('xlsx')}><Icon.sheet /><span>Download Excel<em>Every detail, with filters</em></span></button>
          </Menu>
        </div>
      </div>

      {items && items.length > 0 && (
        <div className="find">
          <div className="search soft">
            <Icon.search />
            <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search" />
            {q && <button className="icon-btn sm" onClick={() => setQ('')} aria-label="Clear search"><Icon.close /></button>}
          </div>
          <div className="chips" role="group" aria-label="Show">
            {types.length > 1 && types.map(([t]) => <button key={t} className={type === t ? 'on' : ''} onClick={() => setType(type === t ? '' : t)}>{t}</button>)}
            {lowCount > 0 && <button className={`warn ${lowOnly ? 'on' : ''}`} onClick={() => setLowOnly((x) => !x)}>Low ({lowCount})</button>}
          </div>
        </div>
      )}

      {error ? <div className="empty"><Icon.alert /><p>{error}</p><button className="btn ghost" onClick={load}><Icon.refresh /><span>Try again</span></button></div>
        : !items ? <div className="loading"><span className="spinner" />Loading…</div>
          : !items.length ? (
            <div className="empty big">
              <span className="tile-icon lg"><I /></span>
              <h3>{all ? 'The store is empty' : `Nothing in ${category.label.toLowerCase()} yet`}</h3>
              <p className="muted">Add the first one: a name and how many is enough.</p>
              {can.manage && !all && <div className="row-center"><button className="btn primary" onClick={() => setOpen('new')}><Icon.plus /><span>Add the first item</span></button><button className="link" onClick={() => setImporting(true)}><Icon.upload />or import a CSV</button></div>}
            </div>
          ) : !shown.length ? (
            <div className="empty"><p className="muted">Nothing matches.</p><button className="link" onClick={() => { setQ(''); setType(''); setLowOnly(false) }}>Show everything</button></div>
          ) : (
            <ul className="rows">
              {shown.map((d) => (
                <li key={d._id} className={d.low ? 'is-low' : ''}>
                  <button className="row-main" onClick={() => setOpen(d)}>
                    <b>{d.name}</b>
                    <span>{[all && short[d.category], [d.make, d.model].filter(Boolean).join(' '), d.location].filter(Boolean).join(' · ') || d.type || d.ref}</span>
                  </button>
                  {d.inProjects > 0 && <span className="in-proj" title="Out in projects, with tags">{fmtNum(d.inProjects)} in projects</span>}
                  {NOTEWORTHY.has(d.condition) && <Condition value={d.condition} labels={condLabels} />}
                  <div className="count">
                    {can.manage && <button onClick={() => adjust(d, -1)} disabled={d.quantity <= 0 || pending[d._id]} aria-label={`One less ${d.name}`}><Icon.minus /></button>}
                    <span title={d.low ? `Running low: keep ${d.minQuantity} or more` : undefined}><b>{fmtNum(d.quantity)}</b><em>{d.unit}</em></span>
                    {can.manage && <button onClick={() => adjust(d, 1)} disabled={pending[d._id]} aria-label={`One more ${d.name}`}><Icon.plus /></button>}
                  </div>
                </li>
              ))}
            </ul>
          )}

      {open && <ItemDrawer api={api} meta={meta} category={all && open !== 'new' ? meta.categories.find((c) => c.key === open.category) || category : category} item={open === 'new' ? null : open} can={can} onClose={() => setOpen(null)} onSaved={changed} onDelete={(d) => setConfirm(d)} />}
      {assigning && <AssignDialog api={api} meta={meta} category={all ? null : category} onClose={() => setAssigning(false)} onDone={changed} />}
      {importing && <ImportDialog api={api} meta={meta} category={category} onClose={() => setImporting(false)} onDone={changed} />}
      {confirm && <Confirm title={`Delete ${confirm.name}?`} text="It is removed from the inventory for good, with its history." onConfirm={remove} onClose={() => setConfirm(null)} busy={busy} />}
    </div>
  )
}
