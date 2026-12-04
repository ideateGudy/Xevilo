import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  Play,
  Pause,
  Download,
  Square,
  Upload,
  Monitor,
  Laptop,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { XeviloLogo } from '../../components/XeviloLogo';
import {
  useStudioStore,
  type AspectRatio,
  type DeviceType,
  type ExportResolution,
} from '../../store/studioStore';
import {
  listRecordings,
  deleteRecording,
  clearAllRecordings,
  type StoredRecording,
} from '../../lib/storage';
import { startScreenCapture, type ActiveRecorder } from '../../lib/recorder';
import { DeviceFrame, DEVICE_LABELS } from '../../components/DeviceFrame';
import { ErrorBoundary } from '../../components/ErrorBoundary';
import { exportStudioToMp4 } from '../../lib/exporter';
import type { CaptureConfig } from '../background';

const PRESET_GRADIENTS = [
  'linear-gradient(135deg, #18181b 0%, #09090b 100%)',
  'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
  'linear-gradient(135deg, #14261c 0%, #090d0b 100%)',
  'linear-gradient(135deg, #27272a 0%, #18181b 100%)',
  'linear-gradient(135deg, #312e81 0%, #0f172a 100%)',
];

const ASPECT_RATIOS: AspectRatio[] = ['16:9', '1:1', '9:16'];
const RESOLUTIONS: ExportResolution[] = ['720p', '1080p', '2k', '4k'];

export default function App() {
  const store = useStudioStore();
  const [recordings, setRecordings] = useState<StoredRecording[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [exportProgress, setExportProgress] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [trimStartSec, setTrimStartSec] = useState(0);
  const [trimEndSec, setTrimEndSec] = useState<number | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [videoReady, setVideoReady] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [musicUrl, setMusicUrl] = useState<string | null>(null);
  const [musicName, setMusicName] = useState<string | null>(null);
  const [musicVolume, setMusicVolume] = useState(0.5);

  const recorderRef = useRef<ActiveRecorder | null>(null);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const musicRef = useRef<HTMLAudioElement | null>(null);

  const recordingUrls = useMemo(() => {
    const map: Record<string, string> = {};
    recordings.forEach((r) => {
      map[r.id] = URL.createObjectURL(r.blob);
    });
    return map;
  }, [recordings]);

  useEffect(() => {
    return () => {
      Object.values(recordingUrls).forEach((url) => URL.revokeObjectURL(url));
    };
  }, [recordingUrls]);

  const refreshRecordings = async () => {
    const items = await listRecordings();
    setRecordings(items);
    return items;
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const incomingId = params.get('recordingId');
    const requestMic = params.get('requestMic');

    if (requestMic === '1') {
      setStatusMsg('Requesting microphone permission...');
      navigator.mediaDevices
        .getUserMedia({ audio: true })
        .then((stream) => {
          stream.getTracks().forEach((t) => t.stop());
          setStatusMsg('Microphone allowed! You can close this tab and start recording.');
        })
        .catch(() => {
          setStatusMsg('Microphone permission was blocked. Enable it in Chrome site settings.');
        });
    }

    void refreshRecordings().then((items) => {
      if (incomingId) {
        const firstSlot = store.slots[0];
        if (firstSlot && items.some((r) => r.id === incomingId)) {
          store.assignRecordingToSlot(firstSlot.id, incomingId);
          setStatusMsg('Recording ready for export');
        }
      }
    });

    chrome.storage?.local?.get(['pendingCapture', 'returnTabId']).then(async (res) => {
      const pending = res?.pendingCapture as CaptureConfig | undefined;
      const returnTabId = res?.returnTabId as number | undefined;
      if (pending) {
        await chrome.storage.local.remove(['pendingCapture', 'returnTabId']);
        void handleStartRecording(pending, returnTabId);
      }
    });

    const onRuntimeMessage = (msg: { type?: string }) => {
      if (msg?.type === 'STUDIO_STOP_CAPTURE' && recorderRef.current) {
        void handleStopRecording();
      }
    };
    chrome.runtime?.onMessage?.addListener(onRuntimeMessage);
    return () => {
      chrome.runtime?.onMessage?.removeListener(onRuntimeMessage);
    };
  }, []);

  useEffect(() => {
    const primarySlot = store.slots[0];
    const assignedRec = primarySlot?.recordingId
      ? recordings.find((r) => r.id === primarySlot.recordingId)
      : undefined;
    const vid = primarySlot ? videoRefs.current[primarySlot.id] : null;

    if (!assignedRec || !vid) {
      setVideoReady(false);
      setIsProcessing(false);
      setDuration(0);
      return;
    }

    const fallbackSec = assignedRec.durationMs > 0 ? assignedRec.durationMs / 1000 : 0;
    if (fallbackSec > 0) setDuration(fallbackSec);

    if (vid.readyState >= 2) {
      setVideoReady(true);
      setIsProcessing(false);
    } else {
      setVideoReady(false);
      setIsProcessing(true);
    }

    const onLoadedMeta = () => {
      if (Number.isFinite(vid.duration) && vid.duration > 0) {
        setDuration(vid.duration);
      } else if (fallbackSec > 0) {
        setDuration(fallbackSec);
      }
    };
    const onCanPlay = () => {
      setVideoReady(true);
      setIsProcessing(false);
    };
    const onTime = () => setCurrentTime(vid.currentTime || 0);

    vid.addEventListener('loadedmetadata', onLoadedMeta);
    vid.addEventListener('loadeddata', onCanPlay);
    vid.addEventListener('canplaythrough', onCanPlay);
    vid.addEventListener('canplay', onCanPlay);
    vid.addEventListener('timeupdate', onTime);
    return () => {
      vid.removeEventListener('loadedmetadata', onLoadedMeta);
      vid.removeEventListener('loadeddata', onCanPlay);
      vid.removeEventListener('canplaythrough', onCanPlay);
      vid.removeEventListener('canplay', onCanPlay);
      vid.removeEventListener('timeupdate', onTime);
    };
  }, [store.slots, recordingUrls, recordings]);

  const togglePlayback = () => {
    const next = !store.isPlaying;
    store.setIsPlaying(next);
    Object.values(videoRefs.current).forEach((v) => {
      if (!v) return;
      if (next) void v.play();
      else v.pause();
    });
    if (musicRef.current) {
      musicRef.current.volume = musicVolume;
      if (next) void musicRef.current.play();
      else musicRef.current.pause();
    }
  };

  const handleUploadMusic = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (musicUrl) URL.revokeObjectURL(musicUrl);
    setMusicUrl(URL.createObjectURL(file));
    setMusicName(file.name);
  };

  const handleSeek = (timeSec: number) => {
    setCurrentTime(timeSec);
    Object.values(videoRefs.current).forEach((v) => {
      if (v) v.currentTime = timeSec;
    });
  };

  const formatTime = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  };

  const handleStartRecording = async (
    config: CaptureConfig = { mode: 'screen', micAudio: false, systemAudio: false },
    returnTabId?: number,
  ) => {
    try {
      setStatusMsg('Select a screen, window, or tab to record...');
      const active = await startScreenCapture(config);
      recorderRef.current = active;
      setIsRecording(true);
      setStatusMsg('Recording in progress...');
      if (returnTabId) {
        void chrome.runtime.sendMessage({ type: 'RETURN_TO_TAB', tabId: returnTabId });
      }
    } catch {
      setStatusMsg('Recording cancelled.');
    }
  };

  const handleRecordForSlot = async (slotId: string, device: DeviceType) => {
    try {
      let mobileWinId: number | undefined;
      if (
        device === 'iphone-17-pro-max' ||
        device === 'android-flagship' ||
        device === 'ipad-pro'
      ) {
        const url = window.prompt(
          'Enter the website URL to record in mobile/tablet view:',
          'https://mavqestra-properties.vercel.app/',
        );
        if (!url) return;
        const isPhone = device === 'iphone-17-pro-max' || device === 'android-flagship';
        const win = await chrome.windows.create({
          url: url.startsWith('http') ? url : `https://${url}`,
          type: 'popup',
          width: isPhone ? 406 : 784,
          height: isPhone ? 860 : 1024,
        });
        mobileWinId = win?.id;
      }

      setStatusMsg('Select the mobile window to start recording...');
      const active = await startScreenCapture({
        mode: 'window',
        micAudio: false,
        systemAudio: false,
      });
      recorderRef.current = active;
      setIsRecording(true);
      setStatusMsg('Recording mobile view...');

      const origStop = active.stop;
      recorderRef.current = {
        ...active,
        stop: async () => {
          const saved = await origStop();
          if (mobileWinId) {
            chrome.windows.remove(mobileWinId).catch(() => {});
          }
          store.assignRecordingToSlot(slotId, saved.id);
          return saved;
        },
      };
    } catch {
      setStatusMsg('Mobile recording cancelled.');
    }
  };

  const handleStopRecording = async () => {
    if (!recorderRef.current) return;
    const saved = await recorderRef.current.stop();
    recorderRef.current = null;
    setIsRecording(false);
    setStatusMsg(`Saved "${saved.name}"`);
    void chrome.runtime.sendMessage({ type: 'FOCUS_STUDIO_TAB' });
    await refreshRecordings();
    const firstSlot = store.slots[0];
    if (firstSlot) {
      store.assignRecordingToSlot(firstSlot.id, saved.id);
    }
  };

  const handleUploadBg = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    store.setCustomBackgroundUrl(url);
    store.setBackgroundType('custom');
  };

  const handleExport = async () => {
    const exportSlots = store.slots
      .map((s) => {
        const video = videoRefs.current[s.id];
        return video ? { device: s.device, video } : null;
      })
      .filter((s): s is { device: DeviceType; video: HTMLVideoElement } => Boolean(s));

    setExportProgress(0);
    setStatusMsg(`Exporting ${store.resolution.toUpperCase()} MP4...`);
    try {
      await exportStudioToMp4({
        aspectRatio: store.aspectRatio,
        resolution: store.resolution,
        backgroundType: store.backgroundType,
        backgroundColor: store.backgroundColor,
        backgroundGradient: store.backgroundGradient,
        customBackgroundUrl: store.customBackgroundUrl,
        borderRadius: store.borderRadius,
        slots: exportSlots,
        durationSec: duration,
        trimStartSec,
        trimEndSec,
        musicUrl,
        musicVolume,
        onProgress: (pct) => setExportProgress(pct),
      });
      setStatusMsg(`Exported xevilo-export-${store.resolution}.mp4`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setTimeout(() => setExportProgress(null), 1200);
    }
  };

  const canvasBackgroundStyle: React.CSSProperties =
    store.backgroundType === 'solid'
      ? { backgroundColor: store.backgroundColor }
      : store.backgroundType === 'gradient'
        ? { backgroundImage: store.backgroundGradient }
        : store.backgroundType === 'custom' && store.customBackgroundUrl
          ? {
              backgroundImage: `url(${store.customBackgroundUrl})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }
          : {
              backgroundImage:
                'linear-gradient(45deg, #1b1f2e 25%, transparent 25%), linear-gradient(-45deg, #1b1f2e 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1b1f2e 75%), linear-gradient(-45deg, transparent 75%, #1b1f2e 75%)',
              backgroundSize: '20px 20px',
              backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
            };

  return (
    <div className="h-screen w-screen flex flex-col bg-[var(--color-bg-canvas)] text-[var(--color-text-primary)] overflow-hidden">
      {/* Top Toolbar */}
      <header className="h-12 shrink-0 border-b border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] px-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <XeviloLogo className="w-5 h-5" label="Xevilo Studio" />
          {statusMsg && (
            <span className="text-xs text-[var(--color-text-muted)] border-l border-[var(--color-border-subtle)] pl-3">
              {statusMsg}
            </span>
          )}
        </div>

        {/* Center Controls */}
        <div className="flex items-center gap-2">
          {!isRecording ? (
            <button
              type="button"
              onClick={() => void handleStartRecording()}
              className="px-3 py-1.5 rounded-[var(--radius-sm)] bg-[var(--color-bg-elevated)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] text-[var(--color-text-primary)] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <span className="w-2 h-2 rounded-full bg-[var(--color-record)]" />
              Record
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleStopRecording()}
              className="px-3 py-1.5 rounded-[var(--radius-sm)] bg-[var(--color-record)] hover:bg-[var(--color-record-hover)] text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <Square className="w-3 h-3 fill-white" />
              Stop
            </button>
          )}

          <button
            type="button"
            onClick={togglePlayback}
            className="px-2.5 py-1.5 rounded-[var(--radius-sm)] bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] text-xs flex items-center gap-1.5 cursor-pointer hover:bg-[var(--color-bg-hover)]"
          >
            {store.isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {store.isPlaying ? 'Pause' : 'Play'}
          </button>

          {/* Aspect Ratio */}
          <div className="flex bg-[var(--color-bg-canvas)] rounded-[var(--radius-sm)] p-0.5 border border-[var(--color-border-subtle)]">
            {ASPECT_RATIOS.map((ar) => (
              <button
                key={ar}
                type="button"
                onClick={() => store.setAspectRatio(ar)}
                className={`px-2 py-1 text-[11px] font-mono tabular-nums rounded-[4px] cursor-pointer transition-colors ${
                  store.aspectRatio === ar
                    ? 'bg-[var(--color-bg-elevated)] text-[var(--color-text-primary)]'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)]'
                }`}
              >
                {ar}
              </button>
            ))}
          </div>
        </div>

        {/* Export Controls */}
        <div className="flex items-center gap-2">
          <select
            value={store.resolution}
            onChange={(e) => store.setResolution(e.target.value as ExportResolution)}
            aria-label="Export resolution"
            className="bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] rounded-[var(--radius-sm)] px-2.5 py-1.5 text-xs font-mono text-[var(--color-text-primary)] cursor-pointer"
          >
            {RESOLUTIONS.map((res) => (
              <option key={res} value={res}>
                {res.toUpperCase()}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={exportProgress !== null}
            onClick={() => void handleExport()}
            className="px-3.5 py-1.5 rounded-[var(--radius-sm)] bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] disabled:opacity-50 text-[var(--color-accent-ink)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            {exportProgress !== null ? `Exporting ${exportProgress}%` : 'Export MP4'}
          </button>
        </div>
      </header>

      {/* Main 3-Column Workspace */}
      <div className="flex-1 flex min-h-0">
        {/* Left Sidebar: Devices & Recordings */}
        <aside className="w-72 shrink-0 border-r border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-4 overflow-y-auto space-y-5">
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
                Device Mockups ({store.slots.length}/3)
              </h2>
              {store.slots.length < 3 && (
                <button
                  type="button"
                  onClick={() => store.addSlot('iphone-17-pro-max')}
                  className="text-xs text-[var(--color-accent-hover)] hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Device
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              {store.slots.map((slot, idx) => (
                <div
                  key={slot.id}
                  className="p-2.5 rounded-[var(--radius-md)] bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium">Device {idx + 1}</span>
                    {store.slots.length > 1 && (
                      <button
                        type="button"
                        onClick={() => store.removeSlot(slot.id)}
                        className="text-[var(--color-text-muted)] hover:text-[var(--color-danger)] cursor-pointer"
                        aria-label="Remove device"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <select
                    value={slot.device}
                    onChange={(e) => store.updateSlotDevice(slot.id, e.target.value as DeviceType)}
                    className="w-full bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] rounded-[var(--radius-sm)] px-2 py-1.5 text-xs"
                  >
                    {(Object.keys(DEVICE_LABELS) as DeviceType[]).map((d) => (
                      <option key={d} value={d}>
                        {DEVICE_LABELS[d]}
                      </option>
                    ))}
                  </select>

                  <select
                    value={slot.recordingId ?? ''}
                    onChange={(e) =>
                      store.assignRecordingToSlot(slot.id, e.target.value || null)
                    }
                    className="w-full bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] rounded-[var(--radius-sm)] px-2 py-1.5 text-xs text-[var(--color-text-secondary)]"
                  >
                    <option value="">— No recording assigned —</option>
                    {recordings.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>

                  {(slot.device === 'iphone-17-pro-max' ||
                    slot.device === 'android-flagship' ||
                    slot.device === 'ipad-pro') && (
                    <button
                      type="button"
                      disabled={isRecording}
                      onClick={() => void handleRecordForSlot(slot.id, slot.device)}
                      className="w-full py-1.5 px-2 rounded-[var(--radius-sm)] bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] text-[11px] font-medium text-[var(--color-text-primary)] cursor-pointer disabled:opacity-40"
                    >
                      Record{' '}
                      {slot.device === 'ipad-pro' ? 'Tablet' : 'Mobile (390×844)'} View
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Quick Multi-Device Presets */}
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] mb-2">
              Quick Presets
            </h2>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const first = store.slots[0];
                  if (first) store.updateSlotDevice(first.id, 'mac-desktop');
                  if (store.slots.length === 1) store.addSlot('iphone-17-pro-max');
                }}
                className="p-2 rounded-[var(--radius-sm)] bg-[var(--color-bg-elevated)] hover:bg-[var(--color-bg-hover)] text-[11px] text-left border border-[var(--color-border-subtle)] cursor-pointer flex items-center gap-1.5"
              >
                <Monitor className="w-3.5 h-3.5 text-[var(--color-accent-hover)]" />
                Mac + iPhone
              </button>
              <button
                type="button"
                onClick={() => {
                  const first = store.slots[0];
                  if (first) store.updateSlotDevice(first.id, 'macbook-pro');
                  if (store.slots.length === 1) store.addSlot('ipad-pro');
                }}
                className="p-2 rounded-[var(--radius-sm)] bg-[var(--color-bg-elevated)] hover:bg-[var(--color-bg-hover)] text-[11px] text-left border border-[var(--color-border-subtle)] cursor-pointer flex items-center gap-1.5"
              >
                <Laptop className="w-3.5 h-3.5 text-[var(--color-accent-hover)]" />
                Laptop + iPad
              </button>
            </div>
          </div>

          {/* Recordings Library */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
                Local Recordings ({recordings.length})
              </h2>
              {recordings.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    void clearAllRecordings().then(() => {
                      store.slots.forEach((s) => store.assignRecordingToSlot(s.id, null));
                      store.setIsPlaying(false);
                      setStatusMsg('Cleared all local recordings');
                      return refreshRecordings();
                    })
                  }
                  className="text-[11px] text-[var(--color-text-muted)] hover:text-[var(--color-danger)] cursor-pointer"
                >
                  Clear All
                </button>
              )}
            </div>
            {recordings.length === 0 ? (
              <p className="text-xs text-[var(--color-text-muted)]">
                No recordings yet. Click &ldquo;New Recording&rdquo; above to capture.
              </p>
            ) : (
              <div className="space-y-1.5">
                {recordings.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between p-2 rounded-[var(--radius-sm)] bg-[var(--color-bg-elevated)] text-xs"
                  >
                    <span className="truncate pr-2">{r.name}</span>
                    <button
                      type="button"
                      onClick={() => void deleteRecording(r.id).then(refreshRecordings)}
                      className="text-[var(--color-text-muted)] hover:text-[var(--color-danger)] cursor-pointer"
                      aria-label="Delete recording"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* Center: Live Multi-Device Canvas + Trim Bar */}
        <ErrorBoundary>
          <main className="flex-1 flex flex-col items-center justify-center p-6 overflow-auto bg-[var(--color-bg-canvas)] gap-4">
            <div
              className="relative flex items-center justify-center overflow-hidden transition-all shadow-2xl min-h-0"
              style={{
                ...canvasBackgroundStyle,
                aspectRatio: store.aspectRatio.replace(':', ' / '),
                width: store.aspectRatio === '9:16' ? 'min(420px, 100%)' : '100%',
                maxWidth: store.aspectRatio === '1:1' ? '640px' : '960px',
                maxHeight: '100%',
                padding: store.slots.some((s) => s.device === 'full-screen')
                  ? '0px'
                  : `${store.padding}px`,
                borderRadius: '16px',
                gap: `${store.deviceGap}px`,
              }}
            >
              {store.slots.map((slot, idx) => (
                <DeviceFrame
                  key={slot.id}
                  device={slot.device}
                  videoUrl={slot.recordingId ? (recordingUrls[slot.recordingId] ?? null) : null}
                  borderRadius={store.borderRadius}
                  shadowIntensity={store.shadowIntensity}
                  isPlaying={store.isPlaying}
                  muted={isMuted || idx > 0}
                  videoRef={(el) => {
                    videoRefs.current[slot.id] = el;
                  }}
                />
              ))}
            </div>

            {/* Mini Player & Trim Bar */}
            <div className="w-full max-w-[720px] flex flex-wrap items-center justify-between gap-3 px-3.5 py-2 rounded-[var(--radius-md)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] text-xs">
              <div className="flex items-center gap-2.5 flex-1 min-w-[240px]">
                <button
                  type="button"
                  onClick={togglePlayback}
                  disabled={!videoReady}
                  className="p-1.5 rounded-[var(--radius-sm)] bg-[var(--color-bg-elevated)] hover:bg-[var(--color-bg-hover)] disabled:opacity-40 cursor-pointer"
                  aria-label={store.isPlaying ? 'Pause' : 'Play'}
                >
                  {store.isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => setIsMuted(!isMuted)}
                  disabled={!videoReady}
                  className="p-1.5 rounded-[var(--radius-sm)] bg-[var(--color-bg-elevated)] hover:bg-[var(--color-bg-hover)] disabled:opacity-40 cursor-pointer"
                  aria-label={isMuted ? 'Unmute' : 'Mute'}
                >
                  {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                </button>
                <span className="font-mono tabular-nums text-[11px] text-[var(--color-text-secondary)]">
                  {formatTime(currentTime)} / {formatTime(duration)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={duration || 1}
                  step={0.05}
                  value={currentTime}
                  disabled={!videoReady}
                  onChange={(e) => handleSeek(Number(e.target.value))}
                  className="flex-1 accent-[var(--color-text-primary)] cursor-pointer"
                />
                <span
                  className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                    videoReady
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : isProcessing
                        ? 'bg-amber-500/15 text-amber-300'
                        : 'bg-[var(--color-bg-elevated)] text-[var(--color-text-muted)]'
                  }`}
                >
                  {videoReady ? 'Ready' : isProcessing ? 'Processing...' : 'No clip'}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1.5 text-[var(--color-text-secondary)]">
                  <span>In</span>
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    value={trimStartSec}
                    onChange={(e) => setTrimStartSec(Math.max(0, Number(e.target.value)))}
                    className="w-14 bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] rounded px-1.5 py-0.5 font-mono text-[var(--color-text-primary)]"
                  />
                </label>
                <label className="flex items-center gap-1.5 text-[var(--color-text-secondary)]">
                  <span>Out</span>
                  <input
                    type="number"
                    min={0.5}
                    step={0.5}
                    placeholder="Full"
                    value={trimEndSec ?? ''}
                    onChange={(e) =>
                      setTrimEndSec(e.target.value === '' ? null : Math.max(0.5, Number(e.target.value)))
                    }
                    className="w-16 bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] rounded px-1.5 py-0.5 font-mono text-[var(--color-text-primary)]"
                  />
                </label>
              </div>
            </div>
          </main>
        </ErrorBoundary>

        {/* Right Sidebar: Backgrounds & Styling */}
        <aside className="w-72 shrink-0 border-l border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-4 overflow-y-auto space-y-5">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] mb-2.5">
              Background
            </h2>
            <div className="grid grid-cols-4 gap-1.5 mb-3">
              {(['gradient', 'solid', 'transparent', 'custom'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => store.setBackgroundType(t)}
                  className={`py-1.5 rounded-[var(--radius-sm)] text-[11px] capitalize cursor-pointer border ${
                    store.backgroundType === t
                      ? 'bg-[var(--color-accent-subtle)] border-[var(--color-accent)] text-white'
                      : 'bg-[var(--color-bg-elevated)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {store.backgroundType === 'gradient' && (
              <div className="grid grid-cols-5 gap-2">
                {PRESET_GRADIENTS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => store.setBackgroundGradient(g)}
                    className={`h-8 rounded-[var(--radius-sm)] cursor-pointer border ${
                      store.backgroundGradient === g
                        ? 'border-white scale-105'
                        : 'border-transparent'
                    }`}
                    style={{ backgroundImage: g }}
                    aria-label="Select gradient"
                  />
                ))}
              </div>
            )}

            {store.backgroundType === 'solid' && (
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={store.backgroundColor}
                  onChange={(e) => store.setBackgroundColor(e.target.value)}
                  className="w-9 h-9 rounded cursor-pointer bg-transparent border-0"
                />
                <span className="text-xs font-mono text-[var(--color-text-secondary)]">
                  {store.backgroundColor}
                </span>
              </div>
            )}

            {store.backgroundType === 'custom' && (
              <label className="flex items-center justify-center gap-2 p-3 rounded-[var(--radius-md)] border border-dashed border-[var(--color-border-strong)] text-xs text-[var(--color-text-secondary)] hover:text-white cursor-pointer">
                <Upload className="w-4 h-4" />
                Upload Background Image
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadBg}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {/* Canvas Polish Sliders */}
          <div className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
              Canvas &amp; Frame Polish
            </h2>

            <label className="block space-y-1">
              <div className="flex justify-between text-xs text-[var(--color-text-secondary)]">
                <span>Padding</span>
                <span className="font-mono">{store.padding}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={96}
                value={store.padding}
                onChange={(e) => store.setPadding(Number(e.target.value))}
                className="w-full accent-[var(--color-accent)]"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-xs text-[var(--color-text-secondary)]">
                <span>Device Gap</span>
                <span className="font-mono">{store.deviceGap}px</span>
              </div>
              <input
                type="range"
                min={8}
                max={64}
                value={store.deviceGap}
                onChange={(e) => store.setDeviceGap(Number(e.target.value))}
                className="w-full accent-[var(--color-accent)]"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-xs text-[var(--color-text-secondary)]">
                <span>Shadow</span>
                <span className="font-mono">{store.shadowIntensity}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={store.shadowIntensity}
                onChange={(e) => store.setShadowIntensity(Number(e.target.value))}
                className="w-full accent-[var(--color-accent)]"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-xs text-[var(--color-text-secondary)]">
                <span>Corner Radius</span>
                <span className="font-mono">{store.borderRadius}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={32}
                value={store.borderRadius}
                onChange={(e) => store.setBorderRadius(Number(e.target.value))}
                className="w-full accent-[var(--color-accent)]"
              />
            </label>
          </div>

          {/* Background Music */}
          <div className="space-y-3 pt-2 border-t border-[var(--color-border-subtle)]">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
              Background Music
            </h2>
            {musicUrl && (
              <audio
                ref={musicRef}
                src={musicUrl}
                loop
                muted={isMuted}
                className="hidden"
              />
            )}
            {!musicUrl ? (
              <label className="flex items-center justify-center gap-2 p-2.5 rounded-[var(--radius-md)] border border-dashed border-[var(--color-border-strong)] text-xs text-[var(--color-text-secondary)] hover:text-white cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Add Audio Track
                <input
                  type="file"
                  accept="audio/*"
                  onChange={handleUploadMusic}
                  className="hidden"
                />
              </label>
            ) : (
              <div className="space-y-2.5 p-2.5 rounded-[var(--radius-md)] bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs truncate">{musicName}</span>
                  <button
                    type="button"
                    onClick={() => {
                      musicRef.current?.pause();
                      URL.revokeObjectURL(musicUrl);
                      setMusicUrl(null);
                      setMusicName(null);
                    }}
                    className="text-[var(--color-text-muted)] hover:text-[var(--color-danger)] cursor-pointer"
                    aria-label="Remove background music"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <label className="block space-y-1">
                  <div className="flex justify-between text-xs text-[var(--color-text-secondary)]">
                    <span>Music Volume</span>
                    <span className="font-mono tabular-nums">
                      {Math.round(musicVolume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={musicVolume}
                    onChange={(e) => {
                      const vol = Number(e.target.value);
                      setMusicVolume(vol);
                      if (musicRef.current) musicRef.current.volume = vol;
                    }}
                    className="w-full accent-[var(--color-accent)]"
                  />
                </label>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
