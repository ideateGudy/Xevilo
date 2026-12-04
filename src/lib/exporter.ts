import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import type {
  AspectRatio,
  BackgroundType,
  DeviceType,
  ExportResolution,
} from '../store/studioStore';

const RESOLUTION_HEIGHT: Record<ExportResolution, number> = {
  '720p': 720,
  '1080p': 1080,
  '2k': 1440,
  '4k': 2160,
};

export interface ExportSlot {
  device: DeviceType;
  video: HTMLVideoElement;
}

export function getCanvasDimensions(aspectRatio: AspectRatio, resolution: ExportResolution) {
  const h = RESOLUTION_HEIGHT[resolution];
  if (aspectRatio === '1:1') return { width: h, height: h };
  if (aspectRatio === '9:16') return { width: Math.round((h * 9) / 16), height: h };
  return { width: Math.round((h * 16) / 9), height: h };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.closePath();
}

function parseGradientStops(gradientCss: string): string[] {
  const matches = gradientCss.match(/#[0-9a-fA-F]{3,8}/g);
  return matches && matches.length >= 2 ? matches : ['#18181b', '#09090b'];
}

async function loadBgImage(url: string | null): Promise<HTMLImageElement | null> {
  if (!url) return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  backgroundType: BackgroundType,
  backgroundColor: string,
  backgroundGradient: string,
  bgImage: HTMLImageElement | null,
) {
  if (backgroundType === 'custom' && bgImage) {
    const scale = Math.max(width / bgImage.width, height / bgImage.height);
    const dw = bgImage.width * scale;
    const dh = bgImage.height * scale;
    ctx.drawImage(bgImage, (width - dw) / 2, (height - dh) / 2, dw, dh);
    return;
  }

  if (backgroundType === 'gradient') {
    const stops = parseGradientStops(backgroundGradient);
    const grad = ctx.createLinearGradient(0, 0, width, height);
    stops.forEach((color, idx) => {
      grad.addColorStop(idx / Math.max(1, stops.length - 1), color);
    });
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    return;
  }

  ctx.fillStyle = backgroundColor || '#09090b';
  ctx.fillRect(0, 0, width, height);
}

function drawDeviceAndVideo(
  ctx: CanvasRenderingContext2D,
  slot: ExportSlot,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  borderRadius: number,
) {
  const { device, video } = slot;
  const vw = video.videoWidth || 16;
  const vh = video.videoHeight || 9;

  const frameAspect =
    device === 'iphone-17-pro-max' || device === 'android-flagship'
      ? 9 / 19.5
      : device === 'ipad-pro'
        ? 4 / 3
        : device === 'macbook-pro'
          ? 16 / 10
          : 16 / 9.5;

  let fw = boxW;
  let fh = fw / frameAspect;
  if (fh > boxH * 0.88) {
    fh = boxH * 0.88;
    fw = fh * frameAspect;
  }

  const fx = boxX + (boxW - fw) / 2;
  const fy = boxY + (boxH - fh) / 2;

  if (device === 'full-screen') {
    const scale = Math.min(boxW / vw, boxH / vh);
    const dw = vw * scale;
    const dh = vh * scale;
    ctx.drawImage(video, boxX + (boxW - dw) / 2, boxY + (boxH - dh) / 2, dw, dh);
    return;
  }

  if (device === 'none') {
    const scale = Math.min(boxW / vw, boxH / vh);
    const dw = vw * scale;
    const dh = vh * scale;
    const dx = boxX + (boxW - dw) / 2;
    const dy = boxY + (boxH - dh) / 2;
    ctx.save();
    drawRoundedRect(ctx, dx, dy, dw, dh, borderRadius);
    ctx.clip();
    ctx.drawImage(video, dx, dy, dw, dh);
    ctx.restore();
    return;
  }

  const bezelPad = Math.max(8, fw * 0.025);
  const outerRadius =
    device === 'iphone-17-pro-max'
      ? fw * 0.16
      : device === 'android-flagship'
        ? fw * 0.09
        : device === 'ipad-pro'
          ? fw * 0.06
          : fw * 0.03;

  ctx.save();
  ctx.fillStyle = '#14161d';
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = Math.max(2, fw * 0.004);
  drawRoundedRect(ctx, fx, fy, fw, fh, outerRadius);
  ctx.fill();
  ctx.stroke();

  const sx = fx + bezelPad;
  const sy = fy + bezelPad;
  const sw = fw - bezelPad * 2;
  const sh = fh - bezelPad * 2;
  const innerRadius = Math.max(4, outerRadius - bezelPad * 0.6);

  ctx.save();
  drawRoundedRect(ctx, sx, sy, sw, sh, innerRadius);
  ctx.clip();
  ctx.fillStyle = '#000000';
  ctx.fillRect(sx, sy, sw, sh);

  const scale = Math.min(sw / vw, sh / vh);
  const dw = vw * scale;
  const dh = vh * scale;
  ctx.drawImage(video, sx + (sw - dw) / 2, sy + (sh - dh) / 2, dw, dh);
  ctx.restore();

  if (device === 'iphone-17-pro-max') {
    ctx.fillStyle = '#000000';
    drawRoundedRect(ctx, fx + fw * 0.36, sy + bezelPad * 0.5, fw * 0.28, bezelPad * 1.1, 999);
    ctx.fill();
  } else if (device === 'android-flagship') {
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.arc(fx + fw * 0.5, sy + bezelPad * 0.9, Math.max(4, bezelPad * 0.45), 0, Math.PI * 2);
    ctx.fill();
  } else if (device === 'macbook-pro') {
    ctx.fillStyle = '#272a34';
    drawRoundedRect(ctx, fx - fw * 0.03, fy + fh, fw * 1.06, Math.max(8, fh * 0.03), 4);
    ctx.fill();
  } else if (device === 'windows-laptop') {
    ctx.fillStyle = '#94a3b8';
    drawRoundedRect(ctx, fx - fw * 0.03, fy + fh, fw * 1.06, Math.max(8, fh * 0.028), 3);
    ctx.fill();
  } else if (device === 'mac-desktop') {
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(fx + fw * 0.43, fy + fh, fw * 0.14, fh * 0.08);
    drawRoundedRect(
      ctx,
      fx + fw * 0.35,
      fy + fh + fh * 0.08,
      fw * 0.3,
      Math.max(5, fh * 0.015),
      999,
    );
    ctx.fill();
  }

  ctx.restore();
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const fallbackAnchor = () => {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 15_000);
  };

  if (typeof chrome !== 'undefined' && chrome.downloads?.download) {
    chrome.downloads.download({ url, filename, saveAs: true }, () => {
      if (chrome.runtime.lastError) {
        fallbackAnchor();
        return;
      }
      setTimeout(() => URL.revokeObjectURL(url), 15_000);
    });
    return;
  }
  fallbackAnchor();
}

export async function exportStudioToMp4(options: {
  aspectRatio: AspectRatio;
  resolution: ExportResolution;
  backgroundType: BackgroundType;
  backgroundColor: string;
  backgroundGradient: string;
  customBackgroundUrl: string | null;
  borderRadius: number;
  slots: ExportSlot[];
  durationSec?: number;
  trimStartSec?: number;
  trimEndSec?: number | null;
  musicUrl?: string | null;
  musicVolume?: number;
  onProgress?: (pct: number) => void;
}): Promise<void> {
  const {
    aspectRatio,
    resolution,
    backgroundType,
    backgroundColor,
    backgroundGradient,
    customBackgroundUrl,
    borderRadius,
    slots,
    durationSec: fallbackDurationSec,
    trimStartSec = 0,
    trimEndSec = null,
    musicUrl = null,
    musicVolume = 0.5,
    onProgress,
  } = options;
  const { width, height } = getCanvasDimensions(aspectRatio, resolution);

  // Ensure even dimensions for H.264 VideoEncoder
  const encW = width % 2 === 0 ? width : width - 1;
  const encH = height % 2 === 0 ? height : height - 1;

  const canvas = document.createElement('canvas');
  canvas.width = encW;
  canvas.height = encH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize 2D export canvas');

  const bgImage =
    backgroundType === 'custom' ? await loadBgImage(customBackgroundUrl) : null;

  const activeSlots = slots.filter((s) => s.video && s.video.readyState >= 2);
  const measuredDurations = activeSlots
    .map((s) => (Number.isFinite(s.video.duration) && s.video.duration > 0 ? s.video.duration : 0))
    .filter((d) => d > 0);
  const rawDuration =
    measuredDurations.length > 0
      ? Math.max(...measuredDurations)
      : fallbackDurationSec && fallbackDurationSec > 0
        ? fallbackDurationSec
        : 4;
  const endSec = trimEndSec !== null ? Math.min(trimEndSec, rawDuration) : rawDuration;
  const totalSec = Math.max(0.5, Math.min(endSec - trimStartSec, 60));

  const renderComposite = () => {
    drawBackground(
      ctx,
      encW,
      encH,
      backgroundType,
      backgroundColor,
      backgroundGradient,
      bgImage,
    );
    if (activeSlots.length > 0) {
      const hasFullScreen = activeSlots.some((s) => s.device === 'full-screen');
      const count = activeSlots.length;
      const pad = hasFullScreen ? 0 : Math.round(encW * 0.06);
      const gap = hasFullScreen ? 0 : Math.round(encW * 0.03);
      const slotW = (encW - pad * 2 - gap * (count - 1)) / count;
      const slotH = encH - pad * 2;
      activeSlots.forEach((slot, i) => {
        drawDeviceAndVideo(ctx, slot, pad + i * (slotW + gap), pad, slotW, slotH, borderRadius);
      });
    }
  };

  // Collect audio tracks from recorded video slots (system + mic) via captureStream()
  const videoAudioTracks: MediaStreamTrack[] = [];
  activeSlots.forEach((s) => {
    const cap = (
      s.video as HTMLVideoElement & { captureStream?: () => MediaStream }
    ).captureStream?.();
    if (cap) {
      videoAudioTracks.push(...cap.getAudioTracks());
    }
  });

  // Always prefer WebCodecs (H.264 + AAC) + mp4-muxer for WhatsApp/mobile-compatible MP4
  const encoderConfig: VideoEncoderConfig = {
    codec: 'avc1.42001f',
    width: encW,
    height: encH,
    bitrate: resolution === '4k' ? 20_000_000 : 8_000_000,
    framerate: 30,
  };

  let canUseWebCodecs = false;
  if (typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined') {
    try {
      const support = await VideoEncoder.isConfigSupported(encoderConfig);
      canUseWebCodecs = Boolean(support.supported);
    } catch {
      canUseWebCodecs = false;
    }
  }

  if (canUseWebCodecs) {
    try {
      const fps = 30;
      const totalFrames = Math.ceil(totalSec * fps);
      const sampleRate = 48000;
      const channels = 2;

      // Mix recorded video audio + optional background music offline into 48kHz stereo PCM
      let mixedAudioBuffer: AudioBuffer | null = null;
      const hasAudioSources = Boolean(musicUrl) || videoAudioTracks.length > 0;
      if (hasAudioSources && typeof AudioEncoder !== 'undefined') {
        try {
          const offline = new OfflineAudioContext(
            channels,
            Math.ceil(totalSec * sampleRate),
            sampleRate,
          );

          if (musicUrl) {
            const resp = await fetch(musicUrl);
            const arr = await resp.arrayBuffer();
            const decoded = await offline.decodeAudioData(arr);
            const src = offline.createBufferSource();
            src.buffer = decoded;
            src.loop = true;
            const gain = offline.createGain();
            gain.gain.value = musicVolume;
            src.connect(gain);
            gain.connect(offline.destination);
            src.start(0);
          }

          if (activeSlots[0]?.video?.src) {
            try {
              const vResp = await fetch(activeSlots[0].video.src);
              const vArr = await vResp.arrayBuffer();
              const vDecoded = await offline.decodeAudioData(vArr);
              const vSrc = offline.createBufferSource();
              vSrc.buffer = vDecoded;
              vSrc.connect(offline.destination);
              vSrc.start(0, trimStartSec);
            } catch {
              // Video may have no audio track
            }
          }

          mixedAudioBuffer = await offline.startRendering();
        } catch {
          mixedAudioBuffer = null;
        }
      }

      const muxer = new Muxer({
        target: new ArrayBufferTarget(),
        video: { codec: 'avc', width: encW, height: encH },
        ...(mixedAudioBuffer
          ? { audio: { codec: 'aac', numberOfChannels: channels, sampleRate } }
          : {}),
        fastStart: 'in-memory',
      });

      const encoder = new VideoEncoder({
        output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
        error: () => {},
      });
      encoder.configure(encoderConfig);

      let audioEncoder: AudioEncoder | null = null;
      if (mixedAudioBuffer) {
        audioEncoder = new AudioEncoder({
          output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
          error: () => {},
        });
        audioEncoder.configure({
          codec: 'mp4a.40.2',
          numberOfChannels: channels,
          sampleRate,
          bitrate: 128_000,
        });

        const ch0 = mixedAudioBuffer.getChannelData(0);
        const ch1 =
          mixedAudioBuffer.numberOfChannels > 1 ? mixedAudioBuffer.getChannelData(1) : ch0;
        const chunkSize = 1024;
        for (let offset = 0; offset < mixedAudioBuffer.length; offset += chunkSize) {
          const len = Math.min(chunkSize, mixedAudioBuffer.length - offset);
          const planar = new Float32Array(len * 2);
          planar.set(ch0.subarray(offset, offset + len), 0);
          planar.set(ch1.subarray(offset, offset + len), len);
          const audioData = new AudioData({
            format: 'f32-planar',
            sampleRate,
            numberOfFrames: len,
            numberOfChannels: channels,
            timestamp: Math.round((offset / sampleRate) * 1_000_000),
            data: planar,
          });
          audioEncoder.encode(audioData);
          audioData.close();
        }
      }

      for (let i = 0; i < totalFrames; i++) {
        const t = trimStartSec + i / fps;
        await Promise.all(
          activeSlots.map(
            (s) =>
              new Promise<void>((res) => {
                const targetT = Math.min(
                  t,
                  Math.max(
                    0,
                    (Number.isFinite(s.video.duration) ? s.video.duration : totalSec) - 0.01,
                  ),
                );
                if (Math.abs(s.video.currentTime - targetT) < 0.005) {
                  res();
                  return;
                }
                let done = false;
                const finish = () => {
                  if (done) return;
                  done = true;
                  s.video.removeEventListener('seeked', finish);
                  res();
                };
                s.video.addEventListener('seeked', finish);
                setTimeout(finish, 250);
                s.video.currentTime = targetT;
              }),
          ),
        );
        renderComposite();
        const frame = new VideoFrame(canvas, { timestamp: Math.round((i * 1_000_000) / fps) });
        encoder.encode(frame, { keyFrame: i % 60 === 0 });
        frame.close();
        onProgress?.(Math.min(99, Math.round(((i + 1) / totalFrames) * 100)));
      }

      await encoder.flush();
      if (audioEncoder) await audioEncoder.flush();
      muxer.finalize();
      const { buffer } = muxer.target;
      const blob = new Blob([buffer], { type: 'video/mp4' });
      triggerDownload(blob, `xevilo-export-${resolution}.mp4`);
      onProgress?.(100);
      return;
    } catch {
      // Fall back to MediaRecorder if WebCodecs fails mid-encode
    }
  }

  // MediaRecorder path (supports recorded system+mic audio + background music)
  const canvasStream = canvas.captureStream(30);
  const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];
  let musicEl: HTMLAudioElement | null = null;
  let audioCtx: AudioContext | null = null;

  if (hasAnyAudio) {
    audioCtx = new AudioContext();
    const dest = audioCtx.createMediaStreamDestination();

    if (videoAudioTracks.length > 0) {
      const vidAudioSrc = audioCtx.createMediaStreamSource(new MediaStream(videoAudioTracks));
      vidAudioSrc.connect(dest);
    }

    if (musicUrl) {
      musicEl = new Audio(musicUrl);
      musicEl.loop = true;
      const musicSrc = audioCtx.createMediaElementSource(musicEl);
      const gain = audioCtx.createGain();
      gain.gain.value = musicVolume;
      musicSrc.connect(gain);
      gain.connect(dest);
      void musicEl.play();
    }

    tracks.push(...dest.stream.getAudioTracks());
  }

  const stream = new MediaStream(tracks);
  const mimeType = MediaRecorder.isTypeSupported('video/mp4;codecs=avc1,mp4a.40.2')
    ? 'video/mp4;codecs=avc1,mp4a.40.2'
    : MediaRecorder.isTypeSupported('video/mp4')
      ? 'video/mp4'
      : 'video/webm;codecs=vp9,opus';

  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: resolution === '4k' ? 20_000_000 : 10_000_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  activeSlots.forEach((s) => {
    s.video.currentTime = trimStartSec;
    void s.video.play();
  });

  recorder.start(200);
  const start = performance.now();
  const totalMs = totalSec * 1000;

  await new Promise<void>((resolve) => {
    const drawFrame = () => {
      const elapsed = performance.now() - start;
      onProgress?.(Math.min(99, Math.round((elapsed / totalMs) * 100)));
      renderComposite();
      if (elapsed >= totalMs) {
        recorder.stop();
        resolve();
        return;
      }
      requestAnimationFrame(drawFrame);
    };
    requestAnimationFrame(drawFrame);
  });

  await new Promise<void>((resolve) => {
    recorder.onstop = () => {
      musicEl?.pause();
      void audioCtx?.close();
      const blob = new Blob(chunks, { type: mimeType });
      triggerDownload(blob, `xevilo-export-${resolution}.mp4`);
      onProgress?.(100);
      resolve();
    };
  });
}
