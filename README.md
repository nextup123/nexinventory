# Nextup inventory

A separate app for what Nextup owns, in three groups:

1. **IT gadgets**: CPUs, monitors, keyboards, mice, laptops, printers, switches…
2. **Panel items**: SMPS, servo drives, stepper drivers, VFDs, motors, PLCs, relays, MCBs, sensors…
3. **Robot items**: robots (e.g. 20 kg payload robot, 6 Nos; 5 kg payload robot, 3 Nos), controllers, teach pendants, spares…

For each group you can add, edit, delete and search items (name and quantity, plus optional type,
make, model, payload, specs, unit, location, condition, minimum stock, assigned to, serials, supplier,
purchase date, price, notes), take stock in and out with a note (every change is kept in the item's
history), upload a CSV, and export **PDF** or **Excel**.

It has no data of its own: everything is stored in the Nextup hub API (`nextup-hub-api` **1.10.0 or
newer**) on Render, in MongoDB. The hub's address, `https://nexhub-x2s6.onrender.com`, is built in.

**For now there is no sign-in:** the app opens straight on the Overview, and every change is recorded
as "Inventory app". This works because the hub has `INVENTORY_OPEN=true` (the default in 1.10.0), which
means **anyone who knows the hub's address can read and change the inventory** (only the inventory:
everything else in the hub still needs a login). To turn sign-in back on: set `INVENTORY_OPEN=false` on
Render, and `VITE_REQUIRE_LOGIN=true` in this app's `.env.local`.

## Run it

```bash
npm install
npm run dev                     # opens http://localhost:5175, talking to the hub on Render
```

`npm run build` makes a static site in `dist/` that any static host can serve (Render static site,
Netlify, or open it from your computer). To use another hub, set `VITE_HUB_URL` in `.env.local`
(see `.env.example`).

## Who can do what (when sign-in is on)

Without sign-in, everyone can do everything. With sign-in on, the same hub accounts and roles:

| | Founder | HR | Lead | Employee |
|---|---|---|---|---|
| See all three groups, search, export PDF / Excel | ✓ | ✓ | ✓ | ✓ |
| Add, edit, stock in / out, CSV import | ✓ | ✓ | ✓ | |
| Delete items | ✓ | | | |

The hidden super user can do everything. The table lives in the API's `src/permissions.js`
(`inventory.view`, `inventory.manage`, `inventory.delete`) if you want it different.

## CSV import

Press **Import CSV** on a group's page (or on Overview, with a `category` column: IT, Panel or Robot).
Download the template, or use your own sheet: only `name` and `quantity` are needed and headers can be
loose (*Item*, *Qty*, *Nos*, *Brand*, *Model no*, *Remarks*…). In Excel: **File › Save as › CSV UTF-8**.
The file is checked first and nothing is saved until you press **Import**. Items already in the
inventory (same name and model) get their quantity set to the file's number, or added to, or are left
alone: you choose.

## Shortcuts

`/` search, `n` add an item.
