import { ROOMS } from '../../../demos/index';

// Local scans are intentionally absent from public builds. Check before
// initializing WebGL or reading a room's inventory in any entry point.
if (!ROOMS.length) {
  const empty = document.createElement('main');
  empty.style.cssText = 'position:fixed;inset:0;display:grid;place-content:center;padding:24px;background:#151a17;color:#e3e8e5;font:15px/1.6 system-ui;text-align:center';
  empty.innerHTML = `<strong style="color:#c2d7a9">3D Model Anything</strong>
    <h1 style="font-size:26px;margin:10px 0">No rooms available</h1>
    <p style="max-width:44ch;margin:0">${import.meta.env.DEV
      ? 'Add a room under <code>demos/local/</code> to open it here.'
      : 'Private rooms are available in the local viewer. Run <code>npm run dev</code> in your project to open them.'}</p>`;
  document.body.replaceChildren(empty);
} else if (document.body.dataset.page === 'play') {
  await import('./play/main');
} else if (document.body.dataset.page === 'capture') {
  await import('../tools/capture');
} else {
  await import('./main');
}
