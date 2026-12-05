import { buildCaptureTiles } from '@/lib/capture/build';
import { onMessage } from '@/lib/messaging';
import { putCapture } from '@/lib/storage/captures';

// Offscreen document: heavy image work that must not run in the service worker
// (stitching tall pages, encoding exports). Created on demand by the service worker.
// Messages are JSON, so results that include blobs are written to IndexedDB here instead of being sent back.
onMessage(['BUILD_CAPTURE'], async (message) => {
  if (message.target !== 'offscreen') throw new Error('wrong target');
  const built = await buildCaptureTiles(message);
  await putCapture({ ...message.meta, annotations: [], crop: null, ...built });
  return { ok: true, bytes: built.bytes };
});
