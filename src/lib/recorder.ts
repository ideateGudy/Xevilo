import type { CaptureConfig } from '../background';
import { saveRecording, type StoredRecording } from './storage';

export interface ActiveRecorder {
  stop: () => Promise<StoredRecording>;
  cancel: () => void;
}

export async function startScreenCapture(config: CaptureConfig): Promise<ActiveRecorder> {
  const displaySurface =
    config.mode === 'tab' || config.mode === 'region'
      ? 'browser'
      : config.mode === 'window'
        ? 'window'
        : 'monitor';

  const displayStream = await navigator.mediaDevices.getDisplayMedia({
    video: {
      frameRate: { ideal: 60 },
      displaySurface,
    } as MediaTrackConstraints,
    audio: config.systemAudio,
    preferCurrentTab: false,
  } as DisplayMediaStreamOptions);

  let videoTracks: MediaStreamTrack[] = [...displayStream.getVideoTracks()];
  let cropCleanup: (() => void) | null = null;

  // If Custom Area (region) was selected, crop the video stream in real-time on an offscreen canvas
  if (config.mode === 'region' && config.cropRegion) {
    const { x, y, width, height, devicePixelRatio } = config.cropRegion;
    const dpr = devicePixelRatio || 1;
    const sx = Math.max(0, Math.round(x * dpr));
    const sy = Math.max(0, Math.round(y * dpr));
    const sw = Math.max(2, Math.round(width * dpr));
    const sh = Math.max(2, Math.round(height * dpr));

    const sourceVideo = document.createElement('video');
    sourceVideo.srcObject = new MediaStream(videoTracks);
    sourceVideo.muted = true;
    sourceVideo.playsInline = true;
    await sourceVideo.play();

    const cropCanvas = document.createElement('canvas');
    cropCanvas.width = sw;
    cropCanvas.height = sh;
    const ctx = cropCanvas.getContext('2d');

    let rafId = 0;
    const drawCrop = () => {
      if (ctx && sourceVideo.readyState >= 2) {
        ctx.drawImage(sourceVideo, sx, sy, sw, sh, 0, 0, sw, sh);
      }
      rafId = requestAnimationFrame(drawCrop);
    };
    rafId = requestAnimationFrame(drawCrop);

    const croppedStream = cropCanvas.captureStream(60);
    videoTracks = croppedStream.getVideoTracks();
    cropCleanup = () => {
      cancelAnimationFrame(rafId);
      sourceVideo.pause();
      sourceVideo.srcObject = null;
    };
  }

  const rawAudioTracks: MediaStreamTrack[] = [...displayStream.getAudioTracks()];

  let micStream: MediaStream | null = null;
  if (config.micAudio) {
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      rawAudioTracks.push(...micStream.getAudioTracks());
    } catch {
      // Mic permission denied or unavailable; continue with display audio only.
    }
  }

  let finalAudioTracks: MediaStreamTrack[] = [];
  let audioCtx: AudioContext | null = null;
  if (rawAudioTracks.length > 0) {
    audioCtx = new AudioContext();
    const dest = audioCtx.createMediaStreamDestination();
    if (displayStream.getAudioTracks().length > 0) {
      const sysSrc = audioCtx.createMediaStreamSource(
        new MediaStream(displayStream.getAudioTracks()),
      );
      sysSrc.connect(dest);
    }
    if (micStream && micStream.getAudioTracks().length > 0) {
      const micSrc = audioCtx.createMediaStreamSource(micStream);
      micSrc.connect(dest);
    }
    finalAudioTracks = dest.stream.getAudioTracks();
  }

  const combinedStream = new MediaStream([...videoTracks, ...finalAudioTracks]);
  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
    ? 'video/webm;codecs=vp9,opus'
    : 'video/webm';

  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: 8_000_000,
  });

  const chunks: BlobPart[] = [];
  const startedAt = Date.now();

  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  recorder.start(250);

  const stopTracks = () => {
    cropCleanup?.();
    void audioCtx?.close();
    displayStream.getTracks().forEach((t) => t.stop());
    micStream?.getTracks().forEach((t) => t.stop());
  };

  return {
    stop: () =>
      new Promise<StoredRecording>((resolve, reject) => {
        recorder.onstop = async () => {
          stopTracks();
          const blob = new Blob(chunks, { type: mimeType });
          const recording: StoredRecording = {
            id: `rec-${Date.now()}`,
            name: `Recording ${new Date().toLocaleTimeString()}`,
            createdAt: startedAt,
            durationMs: Date.now() - startedAt,
            mimeType,
            blob,
            cropRegion: config.cropRegion,
          };
          await saveRecording(recording);
          resolve(recording);
        };
        recorder.onerror = (e) => {
          stopTracks();
          reject(e);
        };
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      }),
    cancel: () => {
      if (recorder.state !== 'inactive') recorder.stop();
      stopTracks();
    },
  };
}
