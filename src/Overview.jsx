import { useEffect, useState } from 'react'
import { CAT_ICON, Icon, Menu, fmtNum, useToast } from './ui'
import ImportDialog from './ImportDialog'
import AssignDialog from './AssignDialog'

export default function Overview({ api, meta, summary, go, reload, user, can }) {
  const toast = useToast()
  const [low, setLow] = useState(null)
  const [importing, setImporting] = useState(false)
  const [assigning, setAssigning] = useState(false)
  const catLabel = Object.fromEntries(meta.categories.map((c) => [c.key, c.label]))
  useEffect(() => { api.get('/inventory', { low: 1, sort: 'quantity' }).then((r) => setLow(r.items), () => setLow([])) }, [api, summary])

  const exportAll = async (ext) => {
    try { const name = await api.download(`/inventory/export.${ext}`, `nextup-inventory.${ext}`); toast(`Saved ${name}`) } catch (e) { toast(e.message, 'error') }
  }
  const total = (summary || []).reduce((a, s) => ({ items: a.items + s.items, quantity: a.quantity + s.quantity, low: a.low + s.low }), { items: 0, quantity: 0, low: 0 })
  const hour = new Date().getHours()

  return (
    <div className="page calm">
      <div className="hello">
        <h1>Good {hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}{user?.name ? `, ${user.name.split(' ')[0]}` : ''}</h1>
        <p className="muted">{summary ? <>The store has <b>{fmtNum(total.items)}</b> kinds of things. Pick a group to add or update one, or <a href="#/all">see everything</a>.</> : 'Loading…'}</p>
        {can.assign && total.items > 0 && <button className="btn primary hello-cta" onClick={() => setAssigning(true)}><Icon.send /><span>Assign to a project</span></button>}
      </div>

      <div className="tiles">
        {meta.categories.map((c) => {
          const s = summary?.find((x) => x.key === c.key)
          const I = CAT_ICON[c.key]
          return (
            <button key={c.key} className="tile" onClick={() => go(c.key)}>
              <span className="tile-icon"><I /></span>
              <span className="tile-name">{c.label}</span>
              <span className="tile-sub">{s ? (s.items ? `${fmtNum(s.items)} ${s.items === 1 ? 'item' : 'items'}` : 'Empty') : '…'}{s?.low ? <em> · {s.low} low</em> : ''}</span>
              <span className="tile-go"><Icon.chevron /></span>
            </button>
          )
        })}
      </div>

      {low && low.length > 0 && (
        <section className="soft-box">
          <h3>Running low</h3>
          <ul className="soft-list">
            {low.slice(0, 6).map((d) => (
              <li key={d._id}>
                <a href={`#/${d.category}`}><b>{d.name}</b><span>{catLabel[d.category]}</span></a>
                <span className="qty-low">{fmtNum(d.quantity)} <em>left, keep {d.minQuantity}+</em></span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="quiet-actions">
        {can.manage && <button className="link" onClick={() => setImporting(true)}><Icon.upload />Import a CSV</button>}
        <Menu label="Download everything" icon={Icon.download} align="left" plain>
          <button role="menuitem" onClick={() => exportAll('pdf')}><Icon.file /><span>PDF<em>Every group, ready to print</em></span></button>
          <button role="menuitem" onClick={() => exportAll('xlsx')}><Icon.sheet /><span>Excel<em>A sheet per group</em></span></button>
        </Menu>
      </div>

      {assigning && <AssignDialog api={api} meta={meta} category={null} onClose={() => setAssigning(false)} onDone={reload} />}
      {importing && <ImportDialog api={api} meta={meta} category={null} onClose={() => setImporting(false)} onDone={reload} />}
    </div>
  )
}
