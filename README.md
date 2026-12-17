# 3D Model Anything

[![Watch the video: 3D Model Anything](docs/images/thumb-1.png)](https://www.youtube.com/watch?v=JGQCcCzuS88)

Use a room scan and photographs to build an editable Three.js scene. The **scan-to-threejs** skill guides a coding agent through measurement, modeling and comparison with the original photos. Use the **web viewer** to explore the room and document its contents.

## Run the viewer

Use Node.js 22.12+ (or a newer supported release).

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

Records and attachments live in this browser profile at this exact address. `localhost` and `127.0.0.1` have separate storage. Use **Back up room** after changes and keep the unencrypted ZIP securely on another device. **Restore** replaces the selected room’s inventory after confirmation. Clearing site data removes local records.

For a theft report, edit each affected record, choose **Mark as stolen** and enter the quantity missing. Open **Reports** and choose **Theft claim** to add incident details, review totals and export just those losses. Extract the ZIP before opening `report.html` so photos and receipt links work. The ZIP also includes an itemized CSV. A report export cannot be used as a backup. The app does not send reports anywhere.

Run the inventory tests with `node --test tools/inventory.test.mjs`.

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
