import { saveRecording, type StoredRecording } from '../../lib/storage';

let recorder: MediaRecorder | null = null;
let stopTracks: (() => void) | null = null;

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'OFFSCREEN_START_CAPTURE') {
    void startOffscreenCapture(message)
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }

  if (message?.type === 'OFFSCREEN_STOP_CAPTURE') {
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    }
    sendResponse({ ok: true });
    return true;
  }

  return false;
});

async function startOffscreenCapture(opts: {
  streamId: string;
  sourceType?: 'tab' | 'desktop';
  micAudio: boolean;
  systemAudio: boolean;
  cropRegion?: {
    x: number;
    y: number;
    width: number;
    height: number;
    devicePixelRatio: number;
  };
}) {
  const { streamId, sourceType = 'tab', micAudio, systemAudio, cropRegion } = opts;

  let tabStream: MediaStream;
  try {
    tabStream = await navigator.mediaDevices.getUserMedia({
      audio: systemAudio
        ? ({
            mandatory: {
              chromeMediaSource: sourceType,
              chromeMediaSourceId: streamId,
            },
          } as unknown as MediaTrackConstraints)
        : false,
      video: {
        mandatory: {
          chromeMediaSource: sourceType,
          chromeMediaSourceId: streamId,
        },
      } as unknown as MediaTrackConstraints,
    });
  } catch {
    // Fallback to video-only if desktop/window audio constraint is rejected by Chrome
    tabStream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        mandatory: {
          chromeMediaSource: sourceType,
          chromeMediaSourceId: streamId,
        },
      } as unknown as MediaTrackConstraints,
    });
  }

  let videoTracks: MediaStreamTrack[] = [...tabStream.getVideoTracks()];
  let cropCleanup: (() => void) | null = null;

  if (cropRegion) {
    const dpr = cropRegion.devicePixelRatio || 1;
    const sx = Math.max(0, Math.round(cropRegion.x * dpr));
    const sy = Math.max(0, Math.round(cropRegion.y * dpr));
    const sw = Math.max(2, Math.round(cropRegion.width * dpr));
    const sh = Math.max(2, Math.round(cropRegion.height * dpr));

    const sourceVideo = document.createElement('video');
    sourceVideo.srcObject = new MediaStream(videoTracks);
    sourceVideo.muted = true;
    sourceVideo.playsInline = true;
    await sourceVideo.play();

    const cropCanvas = document.createElement('canvas');
    cropCanvas.width = sw;
    cropCanvas.height = sh;
    const ctx = cropCanvas.getContext('2d');

    const drawCrop = () => {
      if (ctx && sourceVideo.readyState >= 2) {
        ctx.drawImage(sourceVideo, sx, sy, sw, sh, 0, 0, sw, sh);
      }
    };
    drawCrop();
    const intervalId = window.setInterval(drawCrop, 1000 / 30);

    videoTracks = cropCanvas.captureStream(30).getVideoTracks();
    cropCleanup = () => {
      window.clearInterval(intervalId);
      sourceVideo.pause();
      sourceVideo.srcObject = null;
    };
  }

  const rawAudioTracks: MediaStreamTrack[] = [...tabStream.getAudioTracks()];
  let micStream: MediaStream | null = null;
  if (micAudio) {
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      rawAudioTracks.push(...micStream.getAudioTracks());
    } catch {
      // Mic permission not yet granted
    }
  }

  let finalAudioTracks: MediaStreamTrack[] = [];
  let audioCtx: AudioContext | null = null;
  if (rawAudioTracks.length > 0) {
    audioCtx = new AudioContext();
    const dest = audioCtx.createMediaStreamDestination();
    if (tabStream.getAudioTracks().length > 0) {
      const tabAudioSrc = audioCtx.createMediaStreamSource(
        new MediaStream(tabStream.getAudioTracks()),
      );
      tabAudioSrc.connect(dest);
      // Keep tab audio audible to the user while recording
      tabAudioSrc.connect(audioCtx.destination);
    }
    if (micStream && micStream.getAudioTracks().length > 0) {
      const micSrc = audioCtx.createMediaStreamSource(micStream);
      micSrc.connect(dest);
    }
    finalAudioTracks = dest.stream.getAudioTracks();
  }

  const combined = new MediaStream([...videoTracks, ...finalAudioTracks]);
  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
    ? 'video/webm;codecs=vp9,opus'
    : 'video/webm';

  const chunks: BlobPart[] = [];
  const startedAt = Date.now();

  recorder = new MediaRecorder(combined, {
    mimeType,
    videoBitsPerSecond: 8_000_000,
  });

  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  stopTracks = () => {
    cropCleanup?.();
    void audioCtx?.close();
    tabStream.getTracks().forEach((t) => t.stop());
    micStream?.getTracks().forEach((t) => t.stop());
  };

  recorder.onstop = async () => {
    stopTracks?.();
    const blob = new Blob(chunks, { type: mimeType });
    const recording: StoredRecording = {
      id: `rec-${Date.now()}`,
      name: `Recording ${new Date().toLocaleTimeString()}`,
      createdAt: startedAt,
      durationMs: Date.now() - startedAt,
      mimeType,
      blob,
      cropRegion,
    };
    await saveRecording(recording);
    chrome.runtime.sendMessage({
      type: 'OFFSCREEN_RECORDING_SAVED',
      recordingId: recording.id,
    });
  };

  recorder.start(250);
}
