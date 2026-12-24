import { formatLength, formatSpeed } from './units.js';

function pickSupportedMime() {
  // Prefer hardware-accelerated H.264 / fast VP8 before heavy software VP9
  const candidates = [
    'video/mp4;codecs=avc1.42E01E',
    'video/mp4;codecs=avc1',
    'video/mp4',
    'video/webm;codecs=h264',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  if (typeof MediaRecorder === 'undefined') return '';
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return '';
}

/**
 * Automated showcase orbit recorder that composites the live WebGL frame
 * together with a minimal telemetry HUD onto an offscreen 2D canvas.
 */
export class ShowcaseRecorder {
  constructor({ renderer, onProgress, onComplete, onError }) {
    this.renderer = renderer;
    this.onProgress = onProgress;
    this.onComplete = onComplete;
    this.onError = onError;

    this.recording = false;
    this._lastCaptureMs = 0;
    this.aspectMode = '1:1';
    this.resMode = '2k';
    this.durationMs = 30000;
    this.startTime = 0;

    this.compCanvas = document.createElement('canvas');
    this.ctx = this.compCanvas.getContext('2d', { alpha: false });
    this.recorder = null;
    this.chunks = [];
    this.mimeType = '';

    // Save camera/renderer dimensions to restore cleanly after export
    this.savedSize = { w: window.innerWidth, h: window.innerHeight };
    this.savedPixelRatio = 1;
    this.savedCamPose = null;
  }

  getPresetConfig(aspectMode, resMode = '2k') {
    const table = {
      '1080p': { '1:1': { w: 1080, h: 1080 }, '16:9': { w: 1920, h: 1080 }, bitrate: 10_000_000 },
      '2k':    { '1:1': { w: 1440, h: 1440 }, '16:9': { w: 2560, h: 1440 }, bitrate: 18_000_000 },
      '4k':    { '1:1': { w: 2160, h: 2160 }, '16:9': { w: 3840, h: 2160 }, bitrate: 30_000_000 },
    };
    const row = table[resMode] || table['2k'];
    const dims = row[aspectMode] || row['1:1'];
    return { w: dims.w, h: dims.h, bitrate: row.bitrate };
  }

  start({ aspectMode, resMode = '2k', camera, controls, updateFrustum }) {
    if (this.recording) return;

    const mime = pickSupportedMime();
    if (!mime) {
      this.onError?.('MediaRecorder is not supported in this browser.');
      return;
    }

    this.aspectMode = aspectMode;
    this.resMode = resMode;
    this.mimeType = mime;
    const { w, h, bitrate } = this.getPresetConfig(aspectMode, resMode);
    this.compCanvas.width = w;
    this.compCanvas.height = h;
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.imageSmoothingQuality = 'high';

    this.savedSize = { w: window.innerWidth, h: window.innerHeight };
    this.savedPixelRatio = this.renderer.getPixelRatio();
    this.savedCamPose = {
      pos: camera.position.clone(),
      target: controls.target.clone(),
    };

    // Temporarily render WebGL at crisp native export dimensions
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    updateFrustum(w / h);

    const stream = this.compCanvas.captureStream(30);
    this.chunks = [];

    try {
      this.recorder = new MediaRecorder(stream, {
        mimeType: mime,
        videoBitsPerSecond: bitrate,
      });
    } catch {
      this.recorder = new MediaRecorder(stream);
      this.mimeType = this.recorder.mimeType || 'video/webm';
    }

    this.recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) this.chunks.push(ev.data);
    };

    this.recorder.onstop = () => {
      const ext = this.mimeType.includes('mp4') ? 'mp4' : 'webm';
      const blob = new Blob(this.chunks, { type: this.mimeType || 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      a.download = `crane-utility-clearance-${this.aspectMode.replace(':', 'x')}-${this.resMode}-${stamp}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      this.onComplete?.(ext);
    };

    this.recording = true;
    this.startTime = performance.now();
    this.recorder.start(1000);
  }

  /**
   * Advances automated orbit and composites frame onto recording canvas.
   * Returns true if still recording.
   */
  tick({ camera, controls, scene, state, telemetry, updateFrustum }) {
    if (!this.recording) return false;
    const _nowCap = performance.now();
    if (this._lastCaptureMs && _nowCap - this._lastCaptureMs < 32) return;
    this._lastCaptureMs = _nowCap;

    const elapsed = performance.now() - this.startTime;
    const progress = Math.min(1, elapsed / this.durationMs);

    // Smooth 360° showcase orbit around diorama center with subtle elevation breathing
    const angle = progress * Math.PI * 2 + Math.PI * 0.22;
    const radius = 58;
    const y = 40 + Math.sin(progress * Math.PI * 2) * 3.5;
    camera.position.set(
      controls.target.x + Math.cos(angle) * radius,
      y,
      controls.target.z + Math.sin(angle) * radius
    );
    camera.lookAt(controls.target);

    // Render live scene at target export dimensions
    this.renderer.render(scene, camera);

    const w = this.compCanvas.width;
    const h = this.compCanvas.height;
    const ctx = this.ctx;

    ctx.drawImage(this.renderer.domElement, 0, 0, w, h);

    // Minimalist engineering overlay badge (scaled proportionally from height so 16:9 and 1:1 stay balanced)
    const scale = h / 1080;
    const pad = Math.round(36 * scale);

    // Top-left title card
    ctx.save();
    ctx.fillStyle = 'rgba(20, 32, 42, 0.72)';
    const boxW = Math.round(420 * scale);
    const boxH = Math.round(86 * scale);
    this.#roundRect(ctx, pad, pad, boxW, boxH, Math.round(12 * scale));
    ctx.fill();

    ctx.fillStyle = '#A8D0E6';
    ctx.font = `600 ${Math.round(13 * scale)}px "IBM Plex Mono", monospace`;
    ctx.fillText('CONCEPTUAL FIELD SIMULATION', pad + 18 * scale, pad + 28 * scale);

    ctx.fillStyle = '#F2F6F9';
    ctx.font = `700 ${Math.round(24 * scale)}px "Space Grotesk", sans-serif`;
    ctx.fillText('Crane & Utility Clearance', pad + 18 * scale, pad + 60 * scale);

    // Bottom telemetry strip
    const barH = Math.round(64 * scale);
    const barY = h - pad - barH;
    ctx.fillStyle = 'rgba(20, 32, 42, 0.76)';
    this.#roundRect(ctx, pad, barY, w - pad * 2, barH, Math.round(12 * scale));
    ctx.fill();

    const statusColor = state.deenergized
      ? '#9EB2BF'
      : telemetry.isEncroaching
      ? '#F25A4B'
      : telemetry.isCaution
      ? '#F0B840'
      : '#42D0DD';

    const statusText = state.deenergized
      ? 'DE-ENERGIZED'
      : telemetry.isEncroaching
      ? 'MAD ENCROACHMENT'
      : telemetry.isCaution
      ? 'CAUTION MARGIN'
      : 'CLEAR OF MAD';

    ctx.fillStyle = statusColor;
    ctx.beginPath();
    ctx.arc(pad + 26 * scale, barY + barH / 2, 6 * scale, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = statusColor;
    ctx.font = `600 ${Math.round(16 * scale)}px "IBM Plex Mono", monospace`;
    ctx.fillText(statusText, pad + 42 * scale, barY + 38 * scale);

    const readout = `CLR ${formatLength(telemetry.minWireDistFt, state.unitSystem)}  ·  REF ${formatLength(state.madFt, state.unitSystem)}  ·  ${state.voltageKey} kV  ·  WIND ${formatSpeed(state.windMph, state.unitSystem)}`;
    ctx.fillStyle = '#E5EEF4';
    ctx.font = `500 ${Math.round(15 * scale)}px "IBM Plex Mono", monospace`;
    const rWidth = ctx.measureText(readout).width;
    ctx.fillText(readout, w - pad - 20 * scale - rWidth, barY + 38 * scale);

    // Micro disclaimer line along very bottom
    ctx.fillStyle = 'rgba(240, 246, 250, 0.78)';
    ctx.font = `500 ${Math.round(11 * scale)}px "IBM Plex Mono", monospace`;
    ctx.fillText(
      'Educational conceptual visualization only — not for lift planning or PE sign-off.',
      pad + 6 * scale,
      h - Math.round(pad * 0.35)
    );
    ctx.restore();

    this.onProgress?.(progress);

    if (progress >= 1) {
      this.stop({ camera, controls, updateFrustum });
      return false;
    }
    return true;
  }

  stop({ camera, controls, updateFrustum }) {
    if (!this.recording) return;
    this.recording = false;
    this._lastCaptureMs = 0;

    if (this.recorder && this.recorder.state !== 'inactive') {
      this.recorder.stop();
    }

    // Restore viewport size & camera
    this.renderer.setPixelRatio(this.savedPixelRatio);
    this.renderer.setSize(this.savedSize.w, this.savedSize.h, true);
    updateFrustum(this.savedSize.w / this.savedSize.h);
    if (this.savedCamPose) {
      camera.position.copy(this.savedCamPose.pos);
      controls.target.copy(this.savedCamPose.target);
      controls.update();
    }
  }

  #roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}
