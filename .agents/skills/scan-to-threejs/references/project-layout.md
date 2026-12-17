# Companion project layout

The repository includes a web viewer and tools for importing room scans.

- `apps/room-viewer/`: viewer and matched-camera capture page.
- `packages/room-runtime/`: geometry helpers, wall builders, materials, lighting, rendering and types.
- `packages/room-physics/`: optional interactive physics.
- `demos/local/<id>/index.ts`: private room modules discovered by the development viewer.
- `data/demos/<id>/`: converted room measurements.
- `data/web-assets/`: browser assets, served at the URL root.
- `data/captures-in/`, `data/scans/`, `data/captures/`: ignored personal inputs and output evidence.

Run `npm ci`, then `npm run dev` from the project root. `npm run build` checks TypeScript and builds the viewer. `npm run preview` serves the production build, which excludes private rooms, raw scans and photos. Add your own assets and room module to use Scan/Overlay and photo comparisons.

Capture is available at `/tools/capture.html`. `cap.sh`, `cmp.sh`, and `cmp_photo.sh` detect this repository layout from the working directory. Set `CAP_URL=http://localhost:5188` for the default viewer server. Override `CAP_OUT`, `PHOTO_DIR`, `CAP_SESSION`, or `CAP_QUERY` as needed. Outside this layout helpers default to `captures/` and `public/<room-id>/photos/`; they do not create a viewer application.

Use `assets/BRIEF.example.md` as a fictional modeling-brief outline. The old room-specific source templates are not distributed: use the maintained runtime types and example implementations instead.

Python conversion and house-import helpers use the standard library. Image preparation and comparisons need Pillow; mesh reconstruction needs NumPy/Open3D/Pillow; light analysis needs NumPy/Pillow. Measurement helpers resolve Node dependencies from the target project's installation. Install dependencies in a project environment rather than changing system Python.

See [the scan format guide](house-capture.md) for the export layout. Preserve serialized keys and format IDs when importing existing scans.
