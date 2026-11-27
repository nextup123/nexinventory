import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CAT_ICON, Condition, Confirm, Icon, Menu, fmtNum, fmtWhen, useToast } from './ui'
import ItemDrawer from './ItemDrawer'
import ImportDialog from './ImportDialog'
import { qs } from './api'

const SORTS = [['name', 'Name'], ['quantity', 'Quantity'], ['type', 'Type'], ['updated', 'Recently changed']]

export default function Inventory({ api, meta, category, can, onChanged }) {
  const toast = useToast()
  const cat = category.key
  const I = CAT_ICON[cat]
  const condLabels = useMemo(() => Object.fromEntries(meta.conditions.map((c) => [c.key, c.label])), [meta])
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [type, setType] = useState('')
  const [condition, setCondition] = useState('')
  const [lowOnly, setLowOnly] = useState(false)
  const [sort, setSort] = useState('name')
  const [selected, setSelected] = useState(new Set())
  const [open, setOpen] = useState(null) // null | 'new' | item
  const [importing, setImporting] = useState(false)
  const [confirm, setConfirm] = useState(null)
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState({}) // id -> true while a +/- is saving
  const searchRef = useRef(null)

  const load = useCallback(() => {
    setError('')
    return api.get('/inventory', { category: cat, sort }).then((r) => setItems(r.items), (e) => setError(e.message))
  }, [api, cat, sort])
  useEffect(() => { load() }, [load])
  const changed = () => { load(); onChanged() }

  // "/" focuses the search, "n" adds an item.
  useEffect(() => {
    const k = (e) => {
      if (e.target.closest('input, textarea, select, [role=dialog]')) return
      if (e.key === '/') { e.preventDefault(); searchRef.current?.focus() }
      if (e.key === 'n' && can.manage) { e.preventDefault(); setOpen('new') }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [can.manage])

  // Filtering happens here: the whole group is already loaded, so typing is instant.
  const shown = useMemo(() => {
    if (!items) return []
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    return items.filter((d) => {
      if (type && d.type !== type) return false
      if (condition && d.condition !== condition) return false
      if (lowOnly && !d.low) return false
      if (!words.length) return true
      const hay = [d.ref, d.name, d.type, d.make, d.model, d.specs, d.location, d.assignedTo, d.serials, d.supplier, d.notes, d.payloadKg ? `${d.payloadKg} kg` : ''].join(' ').toLowerCase()
      return words.every((w) => hay.includes(w))
    })
  }, [items, q, type, condition, lowOnly])
  const typesInUse = useMemo(() => {
    const m = new Map()
    ;(items || []).forEach((d) => { if (d.type) m.set(d.type, (m.get(d.type) || 0) + 1) })
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [items])
  const totals = useMemo(() => ({ qty: shown.reduce((a, d) => a + d.quantity, 0), low: (items || []).filter((d) => d.low).length }), [shown, items])
  const filtered = q || type || condition || lowOnly

  const adjust = async (d, delta) => {
    if (d.quantity + delta < 0) return
    setPending((p) => ({ ...p, [d._id]: true }))
    setItems((list) => list.map((x) => (x._id === d._id ? { ...x, quantity: x.quantity + delta } : x)))
    try {
      const r = await api.post(`/inventory/${d._id}/adjust`, { delta })
      setItems((list) => list.map((x) => (x._id === d._id ? r.item : x)))
      onChanged()
    } catch (e) {
      toast(e.message, 'error'); load()
    } finally { setPending((p) => { const n = { ...p }; delete n[d._id]; return n }) }
  }

  const exportAs = async (ext) => {
    try {
      // The file follows what is on screen: the same search and filters.
      const name = await api.download(`/inventory/export.${ext}${qs({ category: cat, q, type, condition, low: lowOnly ? 1 : '', sort })}`, `inventory.${ext}`)
      toast(filtered ? `Saved ${name} (filtered, ${shown.length} items)` : `Saved ${name}`)
    } catch (e) { toast(e.message, 'error') }
  }

  const remove = async () => {
    setBusy(true)
    try {
      if (confirm.ids.length === 1) await api.del(`/inventory/${confirm.ids[0]}`)
      else await api.post('/inventory/bulk-delete', { ids: confirm.ids })
      toast(confirm.ids.length === 1 ? 'Item deleted' : `${confirm.ids.length} items deleted`)
      setSelected(new Set()); setConfirm(null); setOpen(null); changed()
    } catch (e) { toast(e.message, 'error') } finally { setBusy(false) }
  }

  const allShownSelected = shown.length > 0 && shown.every((d) => selected.has(d._id))
  const toggleAll = () => setSelected(allShownSelected ? new Set() : new Set(shown.map((d) => d._id)))
  const toggle = (id) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="eyebrow"><I /> {category.prefix}</span>
          <h1>{category.label}</h1>
          <p className="muted">
            {items ? <>{fmtNum(items.reduce((a, d) => a + d.quantity, 0))} in stock across {items.length} item{items.length === 1 ? '' : 's'}{totals.low ? <> · <button className="link warn" onClick={() => setLowOnly(true)}>{totals.low} running low</button></> : ''}</> : 'Loading…'}
          </p>
        </div>
        <div className="head-actions">
          <Menu label="Export" icon={Icon.download}>
            <button role="menuitem" onClick={() => exportAs('pdf')}><Icon.file /><span>PDF<em>{category.label}, ready to print</em></span></button>
            <button role="menuitem" onClick={() => exportAs('xlsx')}><Icon.sheet /><span>Excel<em>Every column, with filters</em></span></button>
          </Menu>
          {can.manage && <button className="btn ghost" onClick={() => setImporting(true)}><Icon.upload /><span>Import CSV</span></button>}
          {can.manage && <button className="btn primary" onClick={() => setOpen('new')}><Icon.plus /><span>Add item</span></button>}
        </div>
      </div>

      <div className="toolbar">
        <div className="search">
          <Icon.search />
          <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${category.label.toLowerCase()}…`} aria-label="Search" />
          {q ? <button className="icon-btn sm" onClick={() => setQ('')} aria-label="Clear search"><Icon.close /></button> : <kbd>/</kbd>}
        </div>
        <select value={condition} onChange={(e) => setCondition(e.target.value)} aria-label="Condition">
          <option value="">Any condition</option>
          {meta.conditions.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
          {SORTS.map(([k, l]) => <option key={k} value={k}>Sort: {l}</option>)}
        </select>
        <label className={`toggle ${lowOnly ? 'on' : ''}`}><input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} /><span>Low stock only</span></label>
      </div>
      {typesInUse.length > 1 && (
        <div className="chips" role="group" aria-label="Type">
          <button className={!type ? 'on' : ''} onClick={() => setType('')}>All</button>
          {typesInUse.map(([t, n]) => <button key={t} className={type === t ? 'on' : ''} onClick={() => setType(type === t ? '' : t)}>{t}<em>{n}</em></button>)}
        </div>
      )}

      {selected.size > 0 && (
        <div className="bulkbar">
          <span>{selected.size} selected</span>
          <button className="link" onClick={() => setSelected(new Set())}>Clear</button>
          {can.del && <button className="btn danger sm" onClick={() => setConfirm({ ids: [...selected] })}><Icon.trash /><span>Delete</span></button>}
        </div>
      )}

      {error ? <div className="empty"><Icon.alert /><p>{error}</p><button className="btn ghost" onClick={load}><Icon.refresh /><span>Try again</span></button></div>
        : !items ? <div className="loading"><span className="spinner" />Loading…</div>
          : !items.length ? (
            <div className="empty big">
              <span className="cat-icon lg"><I /></span>
              <h3>No {category.label.toLowerCase()} yet</h3>
              <p className="muted">Add them one by one, or upload a CSV with a name and quantity on each row.</p>
              {can.manage && <div className="row-center"><button className="btn ghost" onClick={() => setImporting(true)}><Icon.upload /><span>Import CSV</span></button><button className="btn primary" onClick={() => setOpen('new')}><Icon.plus /><span>Add item</span></button></div>}
            </div>
          ) : !shown.length ? (
            <div className="empty"><p className="muted">Nothing matches.</p><button className="link" onClick={() => { setQ(''); setType(''); setCondition(''); setLowOnly(false) }}>Clear filters</button></div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    {can.del && <th className="sel"><input type="checkbox" checked={allShownSelected} onChange={toggleAll} aria-label="Select all" /></th>}
                    <th>Item</th>
                    <th>Type</th>
                    <th className="hide-md">{cat === 'robot' ? 'Payload / specs' : 'Specs'}</th>
                    <th className="hide-md">{cat === 'it' ? 'Location / user' : 'Location'}</th>
                    <th>Condition</th>
                    <th className="num">Quantity</th>
                    <th className="acts" aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {shown.map((d) => (
                    <tr key={d._id} className={selected.has(d._id) ? 'picked' : ''} onClick={(e) => { if (!e.target.closest('button, input, a')) setOpen(d) }}>
                      {can.del && <td className="sel"><input type="checkbox" checked={selected.has(d._id)} onChange={() => toggle(d._id)} aria-label={`Select ${d.name}`} /></td>}
                      <td className="item">
                        <b>{d.name}</b>
                        <span className="faint">{[d.ref, [d.make, d.model].filter(Boolean).join(' ')].filter(Boolean).join(' · ')}</span>
                      </td>
                      <td>{d.type || <span className="faint">–</span>}</td>
                      <td className="hide-md clip">{[d.payloadKg ? `${d.payloadKg} kg payload` : '', d.specs].filter(Boolean).join(', ') || <span className="faint">–</span>}</td>
                      <td className="hide-md clip">{[d.location, d.assignedTo].filter(Boolean).join(' · ') || <span className="faint">–</span>}</td>
                      <td><Condition value={d.condition} labels={condLabels} /></td>
                      <td className="num">
                        <div className={`stepper ${d.low ? 'low' : ''}`}>
                          {can.manage && <button onClick={() => adjust(d, -1)} disabled={d.quantity <= 0 || pending[d._id]} aria-label={`One less ${d.name}`}><Icon.minus /></button>}
                          <span title={d.low ? `At or below the minimum (${d.minQuantity})` : undefined}><b>{fmtNum(d.quantity)}</b><em>{d.unit}</em></span>
                          {can.manage && <button onClick={() => adjust(d, 1)} disabled={pending[d._id]} aria-label={`One more ${d.name}`}><Icon.plus /></button>}
                        </div>
                      </td>
                      <td className="acts">
                        {can.manage && <button className="icon-btn sm" onClick={() => setOpen(d)} aria-label={`Edit ${d.name}`} title="Edit"><Icon.edit /></button>}
                        {can.del && <button className="icon-btn sm" onClick={() => setConfirm({ ids: [d._id], name: d.name })} aria-label={`Delete ${d.name}`} title="Delete"><Icon.trash /></button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    {can.del && <td />}
                    <td colSpan={2}><span className="faint">{shown.length} of {items.length} items{filtered ? ' (filtered)' : ''}</span></td>
                    <td className="hide-md" /><td className="hide-md" /><td />
                    <td className="num"><b>{fmtNum(totals.qty)}</b></td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
      {items && items.length > 0 && <p className="hint faint small">Click a row for details and history. Last change {fmtWhen(items.reduce((a, d) => (new Date(d.updatedAt) > new Date(a) ? d.updatedAt : a), items[0].updatedAt))}.</p>}

      {open && <ItemDrawer api={api} meta={meta} category={category} item={open === 'new' ? null : open} can={can} onClose={() => setOpen(null)} onSaved={changed} onDelete={(d) => setConfirm({ ids: [d._id], name: d.name })} />}
      {importing && <ImportDialog api={api} meta={meta} category={category} onClose={() => setImporting(false)} onDone={changed} />}
      {confirm && <Confirm title={confirm.ids.length === 1 ? `Delete ${confirm.name || 'this item'}?` : `Delete ${confirm.ids.length} items?`} text="This removes it from the inventory for good, with its history." onConfirm={remove} onClose={() => setConfirm(null)} busy={busy} />}
    </div>
  )
}
