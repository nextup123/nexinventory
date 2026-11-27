import { useRef, useState } from 'react'
import { Icon, Overlay, useToast } from './ui'

const OUTCOME = { added: 'Will add', updated: 'Will update', skipped: 'Skip', failed: 'Problem' }
const DONE = { added: 'Added', updated: 'Updated', skipped: 'Skipped', failed: 'Not imported' }

export default function ImportDialog({ api, meta, category, onClose, onDone }) {
  const toast = useToast()
  const [file, setFile] = useState(null) // { name, text, rows }
  const [onExisting, setOnExisting] = useState('update')
  const [check, setCheck] = useState(null)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [drag, setDrag] = useState(false)
  const input = useRef(null)
  const where = category ? category.label : 'all groups'

  const pick = async (f) => {
    setError(''); setCheck(null); setResult(null)
    if (!f) return
    if (!/\.(csv|txt)$/i.test(f.name) && f.type !== 'text/csv') return setError('Choose a .csv file. In Excel: File › Save as › CSV UTF-8.')
    if (f.size > 1.5 * 1024 * 1024) return setError('The file is larger than 1.5 MB: split it in two.')
    const text = await f.text()
    const rows = text.split(/\r?\n/).filter((l) => l.trim()).length - 1
    setFile({ name: f.name, text, rows })
    run(text, true)
  }
  async function run(text, dryRun) {
    setBusy(true); setError('')
    try {
      const r = await api.post('/inventory/import', { category: category?.key, csv: text, dryRun, onExisting })
      if (dryRun) setCheck(r)
      else {
        setResult(r)
        toast(`Imported: ${r.counts.added} added, ${r.counts.updated} updated`)
        onDone()
      }
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  const template = async () => {
    try { await api.download(`/inventory/template.csv${category ? `?category=${category.key}` : ''}`, 'inventory-template.csv') } catch (e) { toast(e.message, 'error') }
  }
  const shown = result || check
  const okRows = check ? check.counts.added + check.counts.updated : 0

  return (
    <Overlay kind="dialog wide" onClose={onClose} label="Import CSV">
      <div className="dialog-head">
        <div><span className="eyebrow"><Icon.upload /> Import</span><h2>Import a CSV into {where}</h2></div>
        <button className="icon-btn" onClick={onClose} aria-label="Close"><Icon.close /></button>
      </div>
      <div className="dialog-body">
        {!result && (
          <>
            <div className={`drop ${drag ? 'over' : ''} ${file ? 'has' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]) }}
              onClick={() => input.current?.click()} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') input.current?.click() }}>
              <input ref={input} type="file" accept=".csv,text/csv" hidden onChange={(e) => { pick(e.target.files[0]); e.target.value = '' }} />
              <Icon.file />
              {file ? <div><b>{file.name}</b><span className="faint">{file.rows} row{file.rows === 1 ? '' : 's'} · click to choose another</span></div>
                : <div><b>Drop a CSV file here, or click to choose</b><span className="faint">Needs at least a <code>name</code> and a <code>quantity</code> column{category ? '' : ', and a category column (IT, Electrical, Raw material, Mechanical or Machinery)'}</span></div>}
            </div>
            <div className="import-opts">
              <button className="link" onClick={template}><Icon.download /> Download the template{category ? ` for ${category.label.toLowerCase()}` : ''}</button>
              <div className="opt">
                <span>Items already in the inventory (same name and model)</span>
                <select value={onExisting} onChange={(e) => { setOnExisting(e.target.value); setCheck(null) }}>
                  <option value="update">Update quantity to the file's number</option>
                  <option value="add">Add the file's number to the stock</option>
                  <option value="skip">Leave them as they are</option>
                </select>
              </div>
            </div>
            <p className="faint small">Columns can be named loosely: <i>Item</i>, <i>Qty</i>, <i>Nos</i>, <i>Brand</i>, <i>Model no</i>, <i>Remarks</i>… Optional: unit, tracking (each piece / lot), type, make, model, specs, location, condition, minQuantity, assignedTo, serials, supplier, purchasedOn, unitPrice, notes.</p>
          </>
        )}

        {error && <p className="form-error" role="alert">{error}</p>}
        {busy && <div className="loading small"><span className="spinner" />{check ? 'Importing…' : 'Checking every row…'}</div>}

        {shown && !busy && (
          <div className="check">
            <div className="check-sum">
              {Object.entries(shown.counts).filter(([, n]) => n).map(([k, n]) => <span key={k} className={`pill ${k}`}>{n} {(result ? DONE : OUTCOME)[k].toLowerCase()}</span>)}
              {!result && <span className="faint small">Nothing is saved until you press Import.</span>}
            </div>
            {shown.unknownColumns?.length > 0 && <p className="faint small">Ignored columns: {shown.unknownColumns.join(', ')}</p>}
            <div className="check-table">
              <table className="table compact">
                <thead><tr><th>Row</th><th>Item</th><th>Result</th><th>Details</th></tr></thead>
                <tbody>
                  {shown.results.slice(0, 300).map((r) => (
                    <tr key={r.line} className={r.outcome}>
                      <td className="mono faint">{r.line}</td><td>{r.name || <span className="faint">–</span>}{r.ref && r.ref !== '(new)' && <span className="faint"> · {r.ref}</span>}</td>
                      <td><span className={`pill ${r.outcome}`}>{(result ? DONE : OUTCOME)[r.outcome]}</span></td><td className="muted">{r.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {shown.results.length > 300 && <p className="faint small">…and {shown.results.length - 300} more rows.</p>}
            </div>
          </div>
        )}

        <div className="row-end">
          {result ? <button className="btn primary" onClick={onClose}>Done</button> : (
            <>
              <button className="btn ghost" onClick={onClose}>Cancel</button>
              {file && !check && !busy && <button className="btn ghost" onClick={() => run(file.text, true)}>Check again</button>}
              <button className="btn primary" disabled={!check || !okRows || busy} onClick={() => run(file.text, false)}>
                {check && okRows ? `Import ${okRows} row${okRows === 1 ? '' : 's'}` : 'Import'}
              </button>
            </>
          )}
        </div>
      </div>
    </Overlay>
  )
}
