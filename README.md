# Nextup inventory

A separate app for what Nextup owns, in five groups:

1. **IT**: CPUs, monitors, keyboards, mice, laptops, printers, switches…
2. **Electrical & electronics**: SMPS, servo drives, motors, PLCs, relays, MCBs, sensors, controllers…
3. **Raw material**: aluminium and steel bar, plate, sheet, cable by the metre…
4. **Mechanical**: nuts, bolts, screws, washers, bearings, gearboxes, joint modules…
5. **Machinery**: lathe, VMC, welding machines, compressors…

(Before 1.1 there were three groups. Items in "Panel items" moved to Electrical; "Robot items" moved to
Mechanical, except controllers and teach pendants, which moved to Electrical. Their refs, PNL-3 and RBT-2,
did not change. Old links like #/panel still open the right group.)

For each group you can add, edit, delete and search items (name and quantity, plus optional type,
make, model, payload, specs, unit, location, condition, minimum stock, assigned to, serials, supplier,
purchase date, price, notes), take stock in and out with a note (every change is kept in the item's
history), upload a CSV, and export **PDF** or **Excel**. Each item also says how it gets tagged when it
goes into a project: one tag per piece (a servo drive) or one tag for the lot (40 bolts).

This app is for quick entry into the store. Building a project's tree (project › panel › relays, robot
arm › joint › bolts) with a tag on every part happens in the **company hub dashboard**, on the project's
**Assets** tab: taking parts there lowers the counts here, and each item shows where its tagged pieces went.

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

Press **Import a CSV** in a group's ⋯ menu (or on Home, with a `category` column: IT, Electrical, Raw material, Mechanical or Machinery).
Download the template, or use your own sheet: only `name` and `quantity` are needed and headers can be
loose (*Item*, *Qty*, *Nos*, *Brand*, *Model no*, *Remarks*…). In Excel: **File › Save as › CSV UTF-8**.
The file is checked first and nothing is saved until you press **Import**. Items already in the
inventory (same name and model) get their quantity set to the file's number, or added to, or are left
alone: you choose.

## Shortcuts

`/` search, `n` add an item.

## 1.2: Everything page and Assign to project
**Everything** lists every item from every group on one page. **Assign to project** (on Home and on every list page) opens a box where you tick
many items at once, set how many of each, and send them to a project, optionally into a component (Panel, Computer…). Each item shows
"N in projects". The history on both sides records the move. This needs nextup-hub-api 1.12.
