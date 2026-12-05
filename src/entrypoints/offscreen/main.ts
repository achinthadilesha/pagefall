import { buildCaptureTiles } from '@/lib/capture/build';
import { onMessage } from '@/lib/messaging';
import { defaultBaseName, exportCapture } from '@/lib/export/export';
import { putCapture, getCapture } from '@/lib/storage/captures';

// Offscreen document: heavy image work that must not run in the service worker
// (stitching tall pages, encoding exports). Created on demand by the service worker.
// Messages are JSON, so results that include blobs are written to IndexedDB here instead of being sent back.
onMessage(['BUILD_CAPTURE'], async (message) => {
  if (message.target !== 'offscreen') throw new Error('wrong target');
  const built = await buildCaptureTiles(message);
  await putCapture({ ...message.meta, annotations: [], crop: null, ...built });
  return { ok: true, bytes: built.bytes };
});

// Export straight to a file. Chrome's downloads API isn't available here, so hand the service worker a blob URL.
onMessage(['EXPORT_DIRECT', 'REVOKE_URL'], async (message) => {
  if (message.target !== 'offscreen') throw new Error('wrong target');
  if (message.type === 'REVOKE_URL') {
    URL.revokeObjectURL(message.url);
    return { ok: true };
  }
  const meta = await getCapture(message.captureId);
  if (!meta) return { ok: false, error: 'This capture is no longer available.' };
  try {
    const { blob, ext } = await exportCapture(
      meta,
      { annotations: meta.annotations, crop: meta.crop },
      message.settings,
    );
    const filename = `${defaultBaseName(message.filenameTemplate, meta)}.${ext}`;
    return { ok: true, url: URL.createObjectURL(blob), filename };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Couldn't export the capture." };
  }
});
