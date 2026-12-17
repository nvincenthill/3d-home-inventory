# Viewer checks

After installing the Node dependencies and Pillow, run these checks from the repository root.

```sh
npm run build
node --test tools/*.test.mjs
python3 .agents/skills/scan-to-threejs/scripts/test_house_import.py
python3 tools/audit-public.py
```

Run `npm run dev` to check private rooms in `demos/local/`. The production preview excludes those rooms, their scans and inventory backups.

`docs/public-assets.json` records the SHA-256 hashes of the tracked data files. Review the contents of any new public assets before adding their hashes. The audit verifies the file list and hashes but cannot detect private details in images.
