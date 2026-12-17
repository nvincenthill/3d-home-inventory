# 3D Model Anything

[![Watch the video: 3D Model Anything](docs/images/thumb-1.png)](https://www.youtube.com/watch?v=JGQCcCzuS88)

Capture a room on an iPhone, then use its geometry and photographs to build an editable Three.js scene with an AI coding agent.

[Download the free iPhone app](https://apps.apple.com/app/3d-model-anything/id6825843398) · [App support](https://wesbos.github.io/3d-model-anything/support.html)

This repository includes the **3D Model Anything iPhone app**, a **Three.js viewer** and the **scan-to-threejs agent skill**.

The app records the evidence. The skill guides an agent through measurement, modeling and matched-camera visual comparisons. This is an iterative reconstruction workflow, not a one-click scan-to-perfect-model converter. The current workflow focuses on rooms and interiors.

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

## Capture your own space

[Get 3D Model Anything free on the App Store](https://apps.apple.com/app/3d-model-anything/id6825843398). Scanning requires a LiDAR-equipped iPhone Pro or iPad Pro running iOS/iPadOS 17 or later. Devices without LiDAR can import, view and share existing scans.

See [the iPhone app guide](apps/house-capture/README.md) for scanning, sharing and optionally building from source with Xcode.

Export a room or session through the system share sheet and extract it into an ignored `data/captures-in/<room>/` directory. Exports keep the existing `house-capture/5` contract; changing the app name does not change the files.

## Use the skill

The skill lives at `.agents/skills/scan-to-threejs/SKILL.md`. Open this repository in an agent that supports local skills and ask it to use **scan-to-threejs** with your extracted export. You can also copy that skill directory into your agent's skill directory; the companion viewer/runtime in this repo is still needed for its capture workflow.

Example request:

> Use scan-to-threejs to rebuild the room in data/captures-in/my-room. Inspect the measurements and photos, create an editable scene, and compare rendered views with the original photographs.

Start with [the format guide](.agents/skills/scan-to-threejs/references/house-capture.md) and [project layout](.agents/skills/scan-to-threejs/references/project-layout.md). Helpers need Python 3; photo comparisons need Pillow, and optional depth reconstruction needs NumPy, Open3D and Pillow. Capture scripts use the `agent-browser` CLI.

Create private rooms in `demos/local/<id>/index.ts` and export the room module as the default export. The local viewer discovers these rooms automatically.

## Privacy and licensing

The public build excludes private rooms, scans and inventory backups. Keep your captures private and inspect assets before publishing your own demo.

Reusable source code and the skill are MIT licensed. The supplied office images/textures have separate [asset terms](ASSETS-LICENSE.md). Third-party marks, artwork and depicted products are not licensed by the code license.

See [release status](docs/release-status.md) for validation and iPhone distribution steps.
