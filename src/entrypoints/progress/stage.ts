import {
  PREVIEW_HEIGHT,
  PREVIEW_WIDTH,
  skeletonWidth,
  stripScale,
  viewOffset,
} from '@/lib/capture/progress';
import type { Crop } from '@/lib/messaging';

export interface StageColors {
  fill: string;
  line: string;
  surface: string;
  cobalt: string;
  soft: string;
  /** The check mark drawn on cobalt. */
  onCobalt: string;
}

const ROW = 18;

/**
 * The live page preview: a strip the width of the page that fills in with the real frames as they arrive,
 * placeholder lines for what's still to come, and a scan band marking the part being captured next.
 * Drawn by hand on a canvas so a 30,000 px page costs no more than a short one.
 */
export class Stage {
  private ctx: CanvasRenderingContext2D;
  private dpr = Math.max(1, window.devicePixelRatio || 1);
  private strip: HTMLCanvasElement | null = null;
  private s = 1;
  private pageW = 0;
  private pageH = 0;
  private viewH = 0;
  private capturedBottom = 0;
  private scanTop = 0;
  private offset = 0;
  private target = 0;
  private phase: 'scanning' | 'building' | 'done' | 'other' = 'scanning';
  private phaseAt = 0;
  private raf = 0;
  private last = 0;

  constructor(
    canvas: HTMLCanvasElement,
    private colors: StageColors,
    private reduceMotion: boolean,
  ) {
    canvas.width = Math.round(PREVIEW_WIDTH * this.dpr);
    canvas.height = Math.round(PREVIEW_HEIGHT * this.dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No canvas');
    this.ctx = ctx;
  }

  start() {
    const tick = (now: number) => {
      const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0;
      this.last = now;
      this.draw(now, dt);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop() {
    cancelAnimationFrame(this.raf);
  }

  /** Tell the stage how big the scrolling area is (it can grow while the page loads more). */
  setPage(width: number, height: number, viewHeight: number) {
    if (width <= 0 || height <= 0) return;
    this.viewH = viewHeight;
    if (width === this.pageW && height === this.pageH && this.strip) return;
    const s = stripScale(width, height, this.dpr);
    const next = document.createElement('canvas');
    next.width = Math.max(1, Math.round(width * s * this.dpr));
    next.height = Math.max(1, Math.round(height * s * this.dpr));
    if (this.strip) {
      const k = s / this.s;
      next
        .getContext('2d')!
        .drawImage(this.strip, 0, 0, this.strip.width * k, this.strip.height * k);
      this.capturedBottom *= k;
      this.scanTop *= k;
    }
    this.strip = next;
    this.s = s;
    this.pageW = width;
    this.pageH = height;
  }

  /** Draw a captured frame into the strip. `top` is the frame's scrollTop in CSS px. */
  addFrame(bmp: ImageBitmap, top: number, viewportWidth: number, crop: Crop | null | undefined) {
    if (!this.strip) return;
    const scale = bmp.width / Math.max(1, viewportWidth);
    const sx = crop ? crop.left * scale : 0;
    const sy = crop ? crop.top * scale : 0;
    const sw = crop ? crop.width * scale : bmp.width;
    const sh = crop ? crop.height * scale : bmp.height;
    const cssH = sh / scale;
    const k = this.s * this.dpr;
    const ctx = this.strip.getContext('2d')!;
    ctx.imageSmoothingQuality = 'medium';
    ctx.drawImage(bmp, sx, sy, sw, sh, 0, top * k, this.strip.width, cssH * k);
    this.capturedBottom = Math.max(this.capturedBottom, (top + cssH) * this.s);
  }

  /** Move the scan band to the CSS-px position of the next frame. */
  setScan(top: number) {
    this.scanTop = top * this.s;
  }

  setPhase(phase: 'scanning' | 'building' | 'done' | 'other') {
    if (phase === this.phase) return;
    this.phase = phase;
    this.phaseAt = this.last;
    if (phase === 'building' || phase === 'done') this.scanTop = this.pageH * this.s;
  }

  private draw(now: number, dt: number) {
    const { ctx, colors: c } = this;
    const W = PREVIEW_WIDTH;
    const H = PREVIEW_HEIGHT;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = c.fill;
    ctx.fillRect(0, 0, W, H);
    const strip = this.strip;
    if (!strip) return;
    const stripW = strip.width / this.dpr;
    const stripH = strip.height / this.dpr;
    const x0 = Math.round((W - stripW) / 2);

    this.target = this.phase === 'scanning' ? viewOffset(this.scanTop, stripH) : this.target;
    if (this.phase === 'building' || this.phase === 'done') this.target = 0;
    this.offset = this.reduceMotion
      ? this.target
      : this.offset + (this.target - this.offset) * Math.min(1, dt * 5);
    const off = this.offset;

    // Page background, then what's been captured.
    ctx.save();
    ctx.translate(x0, -off);
    ctx.fillStyle = c.surface;
    ctx.fillRect(0, 0, stripW, stripH);
    ctx.drawImage(strip, 0, 0, stripW, stripH);

    // Not captured yet: placeholder lines with a soft shimmer.
    const from = Math.max(this.capturedBottom, off);
    const to = Math.min(stripH, off + H);
    if (to > from) {
      ctx.fillStyle = c.surface;
      ctx.fillRect(0, from, stripW, to - from);
      ctx.fillStyle = c.line;
      for (let row = Math.floor(from / ROW); row * ROW < to; row++) {
        const y = row * ROW + 6;
        if (y < from) continue;
        const block = row % 11 === 4;
        const h = block ? ROW * 3 : 6;
        const w = block ? stripW - 20 : (stripW - 20) * skeletonWidth(row);
        ctx.beginPath();
        ctx.roundRect(10, y, w, h, block ? 6 : 3);
        ctx.fill();
        if (block) row += 2;
      }
      if (!this.reduceMotion) {
        const gx = ((now / 1600) % 1.6) * (stripW + 120) - 120;
        const g = ctx.createLinearGradient(gx, 0, gx + 120, 0);
        g.addColorStop(0, 'transparent');
        g.addColorStop(0.5, c.surface);
        g.addColorStop(1, 'transparent');
        ctx.globalAlpha = 0.65;
        ctx.fillStyle = g;
        ctx.fillRect(0, from, stripW, to - from);
        ctx.globalAlpha = 1;
      }
    }

    // The band about to be captured.
    if (this.phase === 'scanning' && this.viewH > 0) {
      const bandH = Math.max(6, this.viewH * this.s);
      const y = this.scanTop;
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = c.cobalt;
      ctx.fillRect(0, y, stripW, bandH);
      ctx.globalAlpha = 1;
      ctx.fillStyle = c.cobalt;
      ctx.fillRect(0, y, stripW, 2);
      ctx.fillRect(0, y + bandH - 2, stripW, 2);
      if (!this.reduceMotion) {
        const sweep = y + ((now / 1100) % 1) * bandH;
        ctx.shadowColor = c.soft;
        ctx.shadowBlur = 10;
        ctx.fillStyle = c.soft;
        ctx.fillRect(0, sweep, stripW, 2);
        ctx.shadowBlur = 0;
      }
    }
    ctx.restore();

    // Stitching: a light sweeps the whole preview. Done: a check mark settles in.
    if (this.phase === 'building' && !this.reduceMotion) {
      const y = ((now / 900) % 1) * H;
      ctx.shadowColor = c.soft;
      ctx.shadowBlur = 14;
      ctx.fillStyle = c.soft;
      ctx.fillRect(0, y, W, 2);
      ctx.shadowBlur = 0;
    }
    if (this.phase === 'done') {
      const t = this.reduceMotion ? 1 : Math.min(1, (now - this.phaseAt) / 280);
      const r = 26 * (0.6 + 0.4 * t);
      ctx.globalAlpha = 0.55 * t;
      ctx.fillStyle = c.surface;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = t;
      ctx.fillStyle = c.cobalt;
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = c.onCobalt;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(W / 2 - 11, H / 2 + 1);
      ctx.lineTo(W / 2 - 3, H / 2 + 9);
      ctx.lineTo(W / 2 + 12, H / 2 - 8);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}
