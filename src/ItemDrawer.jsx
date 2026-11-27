import { useEffect, useState } from 'react'
import { CAT_ICON, Condition, Icon, Overlay, fmtMoney, fmtNum, fmtWhen, useToast } from './ui'

const EMPTY = { name: '', quantity: '', unit: 'pcs', type: '', make: '', model: '', payloadKg: '', specs: '', location: '', condition: 'working', minQuantity: '', assignedTo: '', serials: '', supplier: '', purchasedOn: '', unitPrice: '', notes: '' }
const fromItem = (d) => Object.fromEntries(Object.keys(EMPTY).map((k) => [k, d[k] == null ? '' : String(d[k])]))

export default function ItemDrawer({ api, meta, category, item, can, onClose, onSaved, onDelete }) {
  const toast = useToast()
  const isNew = !item
  const [full, setFull] = useState(item)
  const [f, setF] = useState(item ? fromItem(item) : { ...EMPTY, unit: category.key === 'robot' ? 'Nos' : 'pcs' })
  const [editing, setEditing] = useState(isNew)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [more, setMore] = useState(false)
  const [adj, setAdj] = useState({ delta: '', note: '', dir: 1 })
  const condLabels = Object.fromEntries(meta.conditions.map((c) => [c.key, c.label]))
  const I = CAT_ICON[category.key]

  // The list leaves out the history: fetch the whole item.
  useEffect(() => { if (item) api.get(`/inventory/${item._id}`).then((r) => { setFull(r.item) }).catch(() => {}) }, [api, item])
  useEffect(() => { if (!isNew && full && (full.serials || full.supplier || full.purchasedOn || full.unitPrice != null || full.notes)) setMore(true) }, [isNew, full])

  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const save = async (e, again) => {
    e?.preventDefault()
    setBusy(true); setError('')
    try {
      const body = { ...f }
      if (category.key !== 'robot' && !body.payloadKg) delete body.payloadKg
      if (isNew) {
        const r = await api.post('/inventory', { ...body, category: category.key })
        toast(`Added ${r.item.name} (${r.item.ref})`)
        onSaved()
        if (again) { setF((x) => ({ ...EMPTY, unit: x.unit, type: x.type, location: x.location, condition: x.condition })); document.querySelector('.drawer input[name=name]')?.focus() } else onClose()
      } else {
        const r = await api.patch(`/inventory/${item._id}`, body)
        setFull(r.item); setF(fromItem(r.item)); setEditing(false)
        toast('Saved')
        onSaved()
      }
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  const doAdjust = async (e) => {
    e.preventDefault()
    const n = Number(adj.delta)
    if (!Number.isInteger(n) || n <= 0) return setError('Enter how many, a whole number')
    setBusy(true); setError('')
    try {
      const r = await api.post(`/inventory/${item._id}/adjust`, { delta: n * adj.dir, note: adj.note })
      setFull(r.item); setF(fromItem(r.item)); setAdj({ delta: '', note: '', dir: adj.dir })
      toast(`${adj.dir > 0 ? 'Added' : 'Took out'} ${n}. Now ${r.item.quantity} ${r.item.unit}`)
      onSaved()
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  const field = (k, label, props = {}) => (
    <label className={props.wide ? 'wide' : ''}>
      <span>{label}{props.required && <i className="req">*</i>}</span>
      {props.textarea ? <textarea name={k} value={f[k]} onChange={set(k)} rows={props.rows || 3} placeholder={props.placeholder} />
        : <input name={k} value={f[k]} onChange={set(k)} required={props.required} type={props.type || 'text'} inputMode={props.inputMode} min={props.min} step={props.step} placeholder={props.placeholder} list={props.list} autoFocus={props.autoFocus} />}
    </label>
  )

  return (
    <Overlay onClose={onClose} label={isNew ? 'Add item' : item.name}>
      <div className="drawer-head">
        <div>
          <span className="eyebrow"><I /> {isNew ? `New in ${category.label}` : `${full?.ref} · ${category.label}`}</span>
          <h2>{isNew ? 'Add item' : full?.name}</h2>
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="Close"><Icon.close /></button>
      </div>

      {editing ? (
        <form className="drawer-body form" onSubmit={save}>
          <div className="grid2">
            {field('name', 'Name', { required: true, wide: true, autoFocus: true, placeholder: category.example?.name })}
            {field('quantity', 'Quantity', { required: true, type: 'number', min: 0, step: 1, inputMode: 'numeric', placeholder: '0' })}
            <label><span>Unit</span>
              <select value={f.unit} onChange={set('unit')}>
                {[...new Set(['pcs', 'Nos', 'sets', 'boxes', 'm', 'kg', 'pairs', f.unit])].filter(Boolean).map((u) => <option key={u}>{u}</option>)}
              </select>
            </label>
            {field('type', 'Type', { list: `types-${category.key}`, placeholder: category.types[0] })}
            <datalist id={`types-${category.key}`}>{category.types.map((t) => <option key={t} value={t} />)}</datalist>
            <label><span>Condition</span>
              <select value={f.condition} onChange={set('condition')}>{meta.conditions.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}</select>
            </label>
            {field('make', 'Make / brand', { placeholder: category.example?.make })}
            {field('model', 'Model', { placeholder: category.example?.model })}
            {category.key === 'robot' && field('payloadKg', 'Payload (kg)', { type: 'number', min: 0, step: 'any', inputMode: 'decimal', placeholder: '20' })}
            {field('specs', 'Specs', { wide: category.key !== 'robot', placeholder: category.example?.specs })}
            {field('location', 'Location', { placeholder: category.example?.location })}
            {field('minQuantity', 'Minimum stock', { type: 'number', min: 0, step: 1, inputMode: 'numeric', placeholder: 'Warn below…' })}
            {field('assignedTo', category.key === 'it' ? 'Assigned to (person or team)' : 'Assigned to', { wide: true })}
          </div>
          {!more ? <button type="button" className="link more" onClick={() => setMore(true)}><Icon.plus /> Serial numbers, supplier, price, notes</button> : (
            <div className="grid2">
              {field('serials', 'Serial numbers', { textarea: true, wide: true, rows: 2, placeholder: 'One per line, or separated by commas' })}
              {field('supplier', 'Supplier')}
              {field('purchasedOn', 'Purchased on', { type: 'date' })}
              {field('unitPrice', 'Unit price (₹)', { type: 'number', min: 0, step: 'any', inputMode: 'decimal' })}
              <div />
              {field('notes', 'Notes', { textarea: true, wide: true })}
            </div>
          )}
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="drawer-foot">
            {!isNew && <button type="button" className="btn ghost" onClick={() => { setEditing(false); setF(fromItem(full)); setError('') }}>Cancel</button>}
            {isNew && <button type="button" className="btn ghost" onClick={(e) => save(e, true)} disabled={busy}>Save and add another</button>}
            <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : isNew ? 'Add item' : 'Save changes'}</button>
          </div>
        </form>
      ) : full && (
        <div className="drawer-body">
          <div className="big-qty">
            <div><b className={full.low ? 'warn' : ''}>{fmtNum(full.quantity)}</b><span>{full.unit} in stock{full.minQuantity != null && ` · minimum ${full.minQuantity}`}</span></div>
            <Condition value={full.condition} labels={condLabels} />
          </div>
          {can.manage && (
            <form className="adjust" onSubmit={doAdjust}>
              <div className="seg" role="group" aria-label="Stock in or out">
                <button type="button" className={adj.dir > 0 ? 'on' : ''} onClick={() => setAdj((a) => ({ ...a, dir: 1 }))}>Stock in</button>
                <button type="button" className={adj.dir < 0 ? 'on' : ''} onClick={() => setAdj((a) => ({ ...a, dir: -1 }))}>Stock out</button>
              </div>
              <input type="number" min="1" step="1" value={adj.delta} onChange={(e) => setAdj((a) => ({ ...a, delta: e.target.value }))} placeholder="Qty" aria-label="How many" />
              <input value={adj.note} onChange={(e) => setAdj((a) => ({ ...a, note: e.target.value }))} placeholder={adj.dir > 0 ? 'Note: new purchase…' : 'Note: sent to site…'} aria-label="Note" />
              <button className="btn primary sm" disabled={busy || !adj.delta}>{adj.dir > 0 ? 'Add' : 'Take out'}</button>
            </form>
          )}
          {error && <p className="form-error" role="alert">{error}</p>}
          <dl className="facts">
            {[['Type', full.type], ['Make', full.make], ['Model', full.model], ['Payload', full.payloadKg != null ? `${full.payloadKg} kg` : ''], ['Specs', full.specs], ['Location', full.location], ['Assigned to', full.assignedTo], ['Supplier', full.supplier], ['Purchased on', full.purchasedOn], ['Unit price', full.unitPrice != null ? fmtMoney(full.unitPrice) : ''], ['Stock value', full.unitPrice ? fmtMoney(full.unitPrice * full.quantity) : '']]
              .filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
          {full.serials && <div className="block"><h4>Serial numbers</h4><p className="mono small pre">{full.serials}</p></div>}
          {full.notes && <div className="block"><h4>Notes</h4><p className="pre">{full.notes}</p></div>}
          <div className="block">
            <h4><Icon.history /> History</h4>
            <ul className="history">
              {[...(full.history || [])].reverse().slice(0, 30).map((h, i) => (
                <li key={i}>
                  <span className={`chg ${h.change > 0 ? 'up' : h.change < 0 ? 'down' : ''}`}>{h.change > 0 ? `+${h.change}` : h.change}</span>
                  <div><b>{h.note}</b><span className="faint">{h.by} · {fmtWhen(h.at)} · now {h.quantity}</span></div>
                </li>
              ))}
            </ul>
          </div>
          <p className="faint small">Added by {full.createdBy} {fmtWhen(full.createdAt)}{full.updatedBy && ` · last change by ${full.updatedBy} ${fmtWhen(full.updatedAt)}`}</p>
          <div className="drawer-foot">
            {can.del && <button className="btn ghost danger-text" onClick={() => onDelete(full)}><Icon.trash /><span>Delete</span></button>}
            <span className="grow" />
            {can.manage && <button className="btn primary" onClick={() => setEditing(true)}><Icon.edit /><span>Edit</span></button>}
          </div>
        </div>
      )}
    </Overlay>
  )
}
