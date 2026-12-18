# 3D Home Inventory

Scan a room in 3D, rebuild it as an editable Three.js scene, and keep an inventory of what's in it, with receipts and replacement values, in a local database.

Fork of [wesbos/3d-model-anything](https://github.com/wesbos/3d-model-anything) by Wes Bos, extended with inventory management.

[![Watch the video: 3D Model Anything](docs/images/thumb-1.png)](https://www.youtube.com/watch?v=JGQCcCzuS88)

Use a room scan and photographs to build an editable Three.js scene. The **scan-to-threejs** skill guides a coding agent through measurement, modeling and comparison with the original photos. Use the **web viewer** to explore the room and document its contents.

## Run the viewer

Use Node.js 24 (see `.nvmrc`).

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:5188. Explore your rooms in dollhouse, walking, overhead, wireframe and knolling views. The playground is at `/play.html?mode=fpv`.

```sh
npm run build
npm run preview
```

The production preview shows an empty room list because private rooms are available only through the local development server.

## Document belongings

Choose **Inventory** in the viewer. Review a suggestion from the model or choose **Add item** for anything missing. Only saved items count. Enter prices in USD per unit, leave unknown prices blank, and attach photos or receipts. Review scan photos for people, reflections and private details before attaching them.

In **Knolling**, click an object to see its inventory details. Choose **Edit item** to update a saved record or **Review item** to save a model suggestion without leaving the view.

Records are saved by the local development server, not the browser, so clearing site data does not remove them. `npm run dev` keeps them in `data/inventory/`: a local Postgres database (PGlite) in `db/` and attachments in `evidence/`. That folder is ignored by git and holds unencrypted personal and policy details. To back it up, stop the dev server and copy `data/inventory/` to secure storage. **Back up room** still exports one room as a ZIP, and **Restore** replaces the selected room’s inventory after confirmation. The production preview and public build do not save inventory.

Inventories saved in this browser before the database existed are copied into it automatically when you open an inventory, for any room the database does not have yet. A room that is already in the database is never overwritten. The browser copy stays where it was. To test against a separate database, start the dev server with `INVENTORY_DATA_DIR=<folder>`.

For a theft report, edit each affected record, choose **Mark as stolen** and enter the quantity missing. Open **Reports** and choose **Theft claim** to add incident details, review totals and export just those losses. Extract the ZIP before opening `report.html` so photos and receipt links work. The ZIP also includes an itemized CSV. A report export cannot be used as a backup. The app does not send reports anywhere.

Run the inventory tests with `npm test`.

To change the database schema, edit `apps/room-viewer/server/schema.ts`, run `npm run db:generate` and commit the generated SQL in `apps/room-viewer/server/migrations/`. Pending migrations apply automatically when `npm run dev` starts. `npm run db:studio` opens a local browser for the data; stop the dev server first, because only one process can open the database at a time.

## Import a room scan

Extract the scan ZIP into `data/captures-in/<room>/`. Git ignores this directory. The import tools support individual sessions (`house-capture/5`) and whole houses (`house-project/1`).

## Use the skill

The skill lives at `.agents/skills/scan-to-threejs/SKILL.md`. Open this repository in an agent that supports local skills and ask it to use **scan-to-threejs** with your extracted export. You can also copy that skill directory into your agent's skill directory; the companion viewer/runtime in this repo is still needed for its capture workflow.

Example request:

> Use scan-to-threejs to rebuild the room in data/captures-in/my-room. Inspect the measurements and photos, create an editable scene, and compare rendered views with the original photographs.

Start with [the format guide](.agents/skills/scan-to-threejs/references/house-capture.md) and [project layout](.agents/skills/scan-to-threejs/references/project-layout.md). Helpers need Python 3; photo comparisons need Pillow, and optional depth reconstruction needs NumPy, Open3D and Pillow. Capture scripts use the `agent-browser` CLI.

Create private rooms in `demos/local/<id>/index.ts` and export the room module as the default export. The local viewer discovers these rooms automatically.

## Privacy and licensing

The public build excludes private rooms, scans and inventory backups. Keep your captures private and inspect assets before publishing your own demo.

Reusable source code and the skill are MIT licensed. The supplied office images/textures have separate [asset terms](ASSETS-LICENSE.md). Third-party marks, artwork and depicted products are not licensed by the code license.

See [viewer checks](docs/release-status.md) for build, import and privacy checks.
