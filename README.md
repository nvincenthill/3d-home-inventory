# 3D Home Inventory

Scan a room in 3D, rebuild it as an editable Three.js scene, and keep an inventory of what's in it, with receipts and replacement values, in a local database.

Fork of [wesbos/3d-model-anything](https://github.com/wesbos/3d-model-anything) by Wes Bos, extended with inventory management.

[![Watch the original project's video: 3D Model Anything](docs/images/thumb-1.png)](https://www.youtube.com/watch?v=JGQCcCzuS88)

## How it works

1. **Scan.** Capture a room with a LiDAR scanning app and export it, for example a `house-capture` export from the 3D Model Anything iPhone app.
2. **Rebuild.** A coding agent uses the **scan-to-threejs** skill to turn the scan and its photos into an editable Three.js scene, checking its work against the original photographs.
3. **Inventory.** Open the room in the **web viewer** and record what's in it: items, quantities, prices, photos and receipts. The model suggests items it finds in the scene.
4. **Report.** Export an itemized inventory, or a theft claim with just the losses, as a ZIP with an HTML report, a CSV and the evidence files.

Everything runs locally. Inventory data stays on your computer and is never sent anywhere.

## Quick start

Use Node.js 24 (see `.nvmrc`).

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:5188. Explore your rooms in dollhouse, walking, overhead, wireframe and knolling views, and choose **Inventory** to record what's in them. The physics playground is at `/play.html?mode=fpv`.

Your own rooms live in `demos/local/<id>/index.ts`, which git ignores. Export the room module as the default export, and the dev server lists it automatically. See [Rebuild a room](#rebuild-a-room) to create one from a scan.

## Guide: scan and inventory a room

### 1. Get what you need

- An iPhone Pro or iPad Pro with LiDAR, on iOS 17 or newer
- The free **3D Model Anything** app from the App Store
- A Mac with Node.js 24, Python 3 and Pillow (`pip3 install pillow`)
- A coding agent that supports local skills, such as Claude Code or Codex
- The `agent-browser` CLI, which the capture scripts use (`npm install -g agent-browser && agent-browser install`)

### 2. Prepare the room

- Turn on the lights and open the blinds.
- Arrange things the way you want them recorded.
- Put away private documents and close anything confidential on screens.
- Free up storage on your phone.

Start with one room you know well, like an office.

### 3. Scan it

In the app, create a house, tap **Scan a room**, name it, and tap **Scan**. Turn on high-resolution automatic photos for more detail. Walk the room slowly in three passes:

1. **Structure:** walls, corners, floor, ceiling, windows and doors.
2. **Furniture:** desks, chairs, shelves, cabinets and other large pieces.
3. **Details:** electronics, books, plants and small objects, from several angles.

The mesh shows green where photo coverage is good and red where it needs more. Use the shutter for close-ups of anything you want to inventory. When you're done, tap **Finish room**, check the preview, and finish the session.

### 4. Move the scan to your Mac

Open the saved room, tap **Share room (.zip)**, and AirDrop it to your Mac. Keep the original ZIP as a backup.

### 5. Set up the project

```sh
git clone https://github.com/nvincenthill/3d-home-inventory.git
cd 3d-home-inventory
npm ci
npm run dev
```

Open http://127.0.0.1:5188 and check that the example office loads.

### 6. Rebuild the room

Open the project in your coding agent and ask it to rebuild the room. For example:

> Use the scan-to-threejs skill to rebuild my office. Extract the room ZIP in my Downloads folder into data/captures-in/my-office. Use the scan's measurements for the walls, floor, ceiling, windows, doors, furniture and major objects, and keep each object editable. Add it as a private room in demos/local/my-office, compare renders from the original camera positions with the photos, and show me the first working version before adding detail.

Scans, photos and `demos/local/` stay out of git.

### 7. Refine it

Detail comes from repeated comparison against the photos. Ask for one round at a time:

1. **Furniture:** match each major piece's shape, proportions and materials, with before-and-after comparisons.
2. **Small objects:** add electronics, books, plants and shelf contents where the photos show them.
3. **Realism:** match floors, wall colors, finishes and lighting, then fix the biggest differences from the photos.

### 8. Inventory your things

In the viewer, choose your room, then **Inventory**:
- Review the items the model suggests, and add anything it missed.
- Enter quantities and prices, and attach photos and receipts.
- In **Knolling**, click an object to see or edit its record.

Then back up `data/inventory/` to another device. If something is ever stolen, see [File a theft claim](#file-a-theft-claim).

## Inventory

### Record items

Choose **Inventory** in the viewer.
- **Add items:** review a suggestion from the model, or choose **Add item** for anything missing. Only saved items count toward totals.
- **Prices:** enter them in USD per unit, and leave unknown prices blank.
- **Evidence:** attach photos or receipts (JPEG, PNG, WebP or PDF). Check scan photos for people, reflections and private details before attaching them.

In **Knolling**, click an object to see its inventory details. Choose **Edit item** to update a saved record, or **Review item** to save a model suggestion without leaving the view.

A room can include a list of past purchases. The first time you open that room, its records and replacement estimates are imported. Later updates fill in gaps without undoing your edits or bringing back items you removed.

### Where your data is stored

The local dev server saves inventories, not the browser, so clearing site data does not remove them. `npm run dev` keeps everything in `data/inventory/`:
- `db/`: a local Postgres database (PGlite)
- `evidence/`: attachments, named by their SHA-256 hash

That folder is ignored by git and holds unencrypted personal and policy details. The production preview and the public build do not save inventory.

Inventories from earlier versions, which were saved in the browser, are copied into the database automatically. Each one is copied when you open an inventory, if the database doesn't have that room yet. A room already in the database is never overwritten, and the browser copy stays where it was.

### Back up and restore

- **Everything:** stop the dev server and copy `data/inventory/` to secure storage on another device.
- **One room:** choose **Back up room** to export it as a ZIP. **Restore** replaces that room's inventory after you confirm.

### File a theft claim

1. Edit each affected record, choose **Mark as stolen** and enter the quantity missing.
2. Open **Reports**, choose **Theft claim**, and add the incident details.
3. Review the totals and export. The ZIP contains `report.html`, an itemized CSV and the evidence for the lost items only.

Extract the ZIP before opening `report.html`, so its photos and receipt links work. Report exports leave out private order links, and they can't be used as a backup.

## Rebuild a room

Extract a scan export into `data/captures-in/<room>/`, which git ignores. The import tools support single sessions (`house-capture/5`) and whole houses (`house-project/1`).

The skill lives at `.agents/skills/scan-to-threejs/SKILL.md`. Open this repository in an agent that supports local skills and ask it to use **scan-to-threejs** with your export. For example:

> Use scan-to-threejs to rebuild the room in data/captures-in/my-room. Inspect the measurements and photos, create an editable scene, and compare rendered views with the original photographs.

You can copy the skill into another agent's skill folder, but its capture workflow still needs this repo's viewer and runtime. Start with [the format guide](.agents/skills/scan-to-threejs/references/house-capture.md) and [project layout](.agents/skills/scan-to-threejs/references/project-layout.md).

Requirements:
- Python 3 for the helper scripts
- Pillow for photo comparisons
- NumPy, Open3D and Pillow for optional depth reconstruction
- The `agent-browser` CLI for capture scripts

## Development

```sh
npm run build        # typecheck and production build
npm test             # inventory, database and API tests
npm run preview      # production preview (empty room list: private rooms load only in dev)
```

See [viewer checks](docs/release-status.md) for the full set of build, import and privacy checks that CI runs.

**Database changes:**
1. Edit `apps/room-viewer/server/schema.ts`.
2. Run `npm run db:generate`, and commit the generated SQL in `apps/room-viewer/server/migrations/`.
3. Restart `npm run dev`. Pending migrations apply automatically on startup.

To browse the data, stop the dev server and run `npm run db:studio`. Only one process can open the database at a time. To run a second dev server or tests against a separate database, set `INVENTORY_DATA_DIR=<folder>`.

## Privacy and licensing

The public build excludes private rooms, scans and inventory data. Keep your captures private, and check assets before publishing your own demo.

Reusable source code and the skill are MIT licensed. The supplied office images and textures have separate [asset terms](ASSETS-LICENSE.md). Third-party marks, artwork and depicted products are not licensed by the code license.
