import { useEffect, useState } from 'react'
import { CAT_ICON, Condition, Icon, Menu, fmtMoney, fmtNum, fmtWhen, useToast } from './ui'
import ImportDialog from './ImportDialog'

export default function Overview({ api, meta, summary, go, reload, user, can }) {
  const toast = useToast()
  const [low, setLow] = useState(null)
  const [recent, setRecent] = useState(null)
  const [importing, setImporting] = useState(false)
  const condLabels = Object.fromEntries(meta.conditions.map((c) => [c.key, c.label]))
  const catLabel = Object.fromEntries(meta.categories.map((c) => [c.key, c.label]))

  const load = () => {
    api.get('/inventory', { low: 1, sort: 'quantity' }).then((r) => setLow(r.items)).catch(() => setLow([]))
    api.get('/inventory', { sort: 'updated' }).then((r) => setRecent(r.items.slice(0, 8))).catch(() => setRecent([]))
  }
  useEffect(load, [api])

  const exportAll = async (ext) => {
    try { const name = await api.download(`/inventory/export.${ext}`, `nextup-inventory.${ext}`); toast(`Saved ${name}`) } catch (e) { toast(e.message, 'error') }
  }
  const total = (summary || []).reduce((a, s) => ({ items: a.items + s.items, quantity: a.quantity + s.quantity, low: a.low + s.low, value: a.value + s.value }), { items: 0, quantity: 0, low: 0, value: 0 })
  const hour = new Date().getHours()

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="eyebrow">Overview</span>
          <h1>Good {hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}{user?.name ? `, ${user.name.split(' ')[0]}` : ''}</h1>
          <p className="muted">{fmtNum(total.quantity)} things in {fmtNum(total.items)} items across three groups{total.low ? `, ${total.low} running low` : ''}.</p>
        </div>
        <div className="head-actions">
          <Menu label="Export all" icon={Icon.download}>
            <button role="menuitem" onClick={() => exportAll('pdf')}><Icon.file /><span>PDF<em>Every group, ready to print</em></span></button>
            <button role="menuitem" onClick={() => exportAll('xlsx')}><Icon.sheet /><span>Excel<em>A sheet per group</em></span></button>
          </Menu>
          {can.manage && <button className="btn ghost" onClick={() => setImporting(true)}><Icon.upload /><span>Import CSV</span></button>}
        </div>
      </div>

      <div className="cards">
        {meta.categories.map((c) => {
          const s = summary?.find((x) => x.key === c.key)
          const I = CAT_ICON[c.key]
          return (
            <button key={c.key} className="card cat" onClick={() => go(c.key)}>
              <div className="cat-top"><span className="cat-icon"><I /></span><span className="mono faint">{c.prefix}</span></div>
              <h3>{c.label}</h3>
              <p className="faint small">{c.types.slice(0, 4).join(', ')}…</p>
              <div className="stats">
                <div><b>{s ? fmtNum(s.quantity) : '–'}</b><span>in stock</span></div>
                <div><b>{s ? fmtNum(s.items) : '–'}</b><span>items</span></div>
                <div className={s?.low ? 'warn' : ''}><b>{s ? s.low : '–'}</b><span>low</span></div>
              </div>
              <div className="cat-foot"><span className="faint small">{s?.lastUpdated ? `Updated ${fmtWhen(s.lastUpdated)}` : 'Nothing yet'}</span><span className="go">Open <Icon.chevron /></span></div>
            </button>
          )
        })}
      </div>

      <div className="two">
        <section className="card">
          <div className="card-head"><h3>Running low</h3><span className="faint small">At or below minimum stock</span></div>
          {!low ? <div className="loading small"><span className="spinner" /></div>
            : !low.length ? <p className="empty-line">Nothing is below its minimum. Set a minimum stock on an item to be warned here.</p>
              : (
                <ul className="mini-list">
                  {low.map((d) => (
                    <li key={d._id}>
                      <a href={`#/${d.category}`}><b>{d.name}</b><span className="faint">{catLabel[d.category]} · {d.ref}</span></a>
                      <span className="qty-low">{d.quantity}<em> / min {d.minQuantity}</em></span>
                    </li>
                  ))}
                </ul>
              )}
        </section>
        <section className="card">
          <div className="card-head"><h3>Recently changed</h3>{total.value > 0 && <span className="faint small">Stock value {fmtMoney(total.value)}</span>}</div>
          {!recent ? <div className="loading small"><span className="spinner" /></div>
            : !recent.length ? <p className="empty-line">No items yet. Open a group and add the first one, or import a CSV.</p>
              : (
                <ul className="mini-list">
                  {recent.map((d) => (
                    <li key={d._id}>
                      <a href={`#/${d.category}`}><b>{d.name}</b><span className="faint">{catLabel[d.category]} · {d.updatedBy} · {fmtWhen(d.updatedAt)}</span></a>
                      <span className="mini-right"><Condition value={d.condition} labels={condLabels} /><b>{fmtNum(d.quantity)}</b></span>
                    </li>
                  ))}
                </ul>
              )}
        </section>
      </div>

      {importing && <ImportDialog api={api} meta={meta} category={null} onClose={() => setImporting(false)} onDone={() => { reload(); load() }} />}
    </div>
  )
}
