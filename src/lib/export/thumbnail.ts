import { THUMB_MAX_HEIGHT, THUMB_WIDTH } from '../capture/build';
import { effectiveCrop } from '../editor/crop';
import type { Annotation } from '../editor/types';
import type { CaptureMeta } from '../storage/captures';
import { composeCapture } from './compose';

/**
 * The history / popup / minimap thumbnail for a capture as it is now: cropped, with blur, pixelate and redact
 * applied and the other annotations drawn. Only the top of the page is composed, so it stays cheap.
 */
export async function renderThumbnail(
  meta: Pick<CaptureMeta, 'id' | 'width' | 'height' | 'scale' | 'tiles'>,
  doc: { annotations: readonly Annotation[]; crop: CaptureMeta['crop'] },
): Promise<Blob> {
  const base = effectiveCrop(doc.crop, meta.width, meta.height);
  const k = THUMB_WIDTH / base.w;
  const crop = { x: base.x, y: base.y, w: base.w, h: Math.min(base.h, THUMB_MAX_HEIGHT / k) };
  const composed = await composeCapture(
    meta,
    { annotations: doc.annotations, crop },
    { pxPerCss: k * meta.scale, includeAnnotations: true },
  );
  return composed.canvas.convertToBlob({ type: 'image/jpeg', quality: 0.8 });
}
