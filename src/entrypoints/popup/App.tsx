import { useEffect, useState } from 'react';
import {
  Crop,
  Monitor,
  AppWindow,
  Globe,
  Mic,
  Volume2,
  ArrowUpRight,
  Square,
} from 'lucide-react';
import type { CaptureConfig } from '../background';
import { XeviloLogo } from '../../components/XeviloLogo';

type CaptureMode = CaptureConfig['mode'];

const MODES: { id: CaptureMode; label: string; desc: string; icon: typeof Crop }[] = [
  { id: 'region', label: 'Custom Area', desc: 'Drag to crop region', icon: Crop },
  { id: 'tab', label: 'Chrome Tab', desc: 'Active browser tab', icon: Globe },
  { id: 'window', label: 'App Window', desc: 'Single application', icon: AppWindow },
  { id: 'screen', label: 'Full Screen', desc: 'Entire display', icon: Monitor },
];

export default function App() {
  const [mode, setMode] = useState<CaptureMode>('region');
  const [micAudio, setMicAudio] = useState(false);
  const [systemAudio, setSystemAudio] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    let timer: number | undefined;
    chrome.storage.local.get(['isRecording', 'recordingStartedAt']).then((res) => {
      if (res.isRecording) {
        setIsRecording(true);
        const started = (res.recordingStartedAt as number) || Date.now();
        setElapsedSec(Math.max(0, Math.floor((Date.now() - started) / 1000)));
        timer = window.setInterval(() => {
          setElapsedSec(Math.max(0, Math.floor((Date.now() - started) / 1000)));
        }, 500);
      }
    });
    return () => {
      if (timer) window.clearInterval(timer);
    };
  }, []);

  const handleStopActive = async () => {
    await chrome.runtime.sendMessage({ type: 'STOP_TAB_CAPTURE' });
    window.close();
  };

  if (isRecording) {
    const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
    const ss = String(elapsedSec % 60).padStart(2, '0');
    return (
      <div className="w-[328px] bg-[var(--color-bg-canvas)] text-[var(--color-text-primary)] p-4 select-none">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-[var(--color-border-subtle)]">
          <XeviloLogo className="w-5 h-5" label="Xevilo" />
          <span className="text-[11px] font-mono text-red-400">REC {mm}:{ss}</span>
        </div>
        <button
          type="button"
          onClick={handleStopActive}
          className="w-full py-2.5 px-3 rounded-[var(--radius-md)] bg-[var(--color-record)] hover:bg-[var(--color-record-hover)] text-white text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2"
        >
          <Square className="w-3.5 h-3.5 fill-white" />
          Stop &amp; Open Studio
        </button>
      </div>
    );
  }

  const handleStart = async () => {
    setError(null);
    if (micAudio) {
      try {
        const testMic = await navigator.mediaDevices.getUserMedia({ audio: true });
        testMic.getTracks().forEach((t) => t.stop());
      } catch {
        // Chrome popups cannot show the mic permission prompt; open Studio tab to prompt once.
        await chrome.tabs.create({
          url: chrome.runtime.getURL('/studio.html?requestMic=1'),
        });
        window.close();
        return;
      }
    }
    if (mode === 'region' || mode === 'tab') {
      try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (
          !tab?.id ||
          tab.url?.startsWith('chrome://') ||
          tab.url?.startsWith('chrome-extension://')
        ) {
          setError('Switch to a regular webpage to record a region or tab, or choose Window / Screen.');
          return;
        }
        if (mode === 'region') {
          await chrome.tabs.sendMessage(tab.id, {
            type: 'START_REGION_SELECT',
            micAudio,
            systemAudio,
          });
        } else {
          await chrome.runtime.sendMessage({
            type: 'START_TAB_CAPTURE',
            tabId: tab.id,
            micAudio,
            systemAudio,
          });
        }
        window.close();
      } catch {
        setError('Reload the active tab once so Xevilo can attach to the page.');
      }
      return;
    }

    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
    await chrome.runtime.sendMessage({
      type: 'OPEN_STUDIO',
      config: { mode, micAudio, systemAudio } satisfies CaptureConfig,
      returnTabId: activeTab?.id,
    });
    window.close();
  };

  const handleOpenStudio = async () => {
    await chrome.runtime.sendMessage({ type: 'OPEN_STUDIO' });
    window.close();
  };

  return (
    <div className="w-[328px] bg-[var(--color-bg-canvas)] text-[var(--color-text-primary)] p-4 select-none">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-[var(--color-border-subtle)]">
        <XeviloLogo className="w-5 h-5" label="Xevilo" />
        <button
          type="button"
          onClick={handleOpenStudio}
          className="text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] px-2 py-1 rounded-[var(--radius-sm)] hover:bg-[var(--color-bg-elevated)] transition-colors cursor-pointer flex items-center gap-1"
        >
          Open Studio
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Capture Mode Grid */}
      <div className="grid grid-cols-2 gap-1.5 mb-3">
        {MODES.map((m) => {
          const Icon = m.icon;
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`text-left p-2.5 rounded-[var(--radius-md)] border transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--color-bg-elevated)] border-[var(--color-border-strong)] text-[var(--color-text-primary)]'
                  : 'bg-[var(--color-bg-surface)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-elevated)]'
              }`}
            >
              <Icon
                className={`w-4 h-4 mb-2 ${
                  active ? 'text-[var(--color-text-primary)]' : 'text-[var(--color-text-muted)]'
                }`}
              />
              <div className="text-xs font-medium leading-tight">{m.label}</div>
              <div className="text-[11px] text-[var(--color-text-muted)] mt-0.5 leading-tight">
                {m.desc}
              </div>
            </button>
          );
        })}
      </div>

      {/* Audio Toggles */}
      <div className="bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] rounded-[var(--radius-md)] divide-y divide-[var(--color-border-subtle)] mb-3">
        <label className="flex items-center justify-between px-3 py-2 cursor-pointer">
          <span className="flex items-center gap-2 text-xs text-[var(--color-text-secondary)]">
            <Mic className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
            Microphone
          </span>
          <input
            type="checkbox"
            checked={micAudio}
            onChange={(e) => setMicAudio(e.target.checked)}
            className="accent-[var(--color-text-primary)] w-3.5 h-3.5 cursor-pointer"
          />
        </label>
        <label className="flex items-center justify-between px-3 py-2 cursor-pointer">
          <span className="flex items-center gap-2 text-xs text-[var(--color-text-secondary)]">
            <Volume2 className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
            Tab / System Audio
          </span>
          <input
            type="checkbox"
            checked={systemAudio}
            onChange={(e) => setSystemAudio(e.target.checked)}
            className="accent-[var(--color-text-primary)] w-3.5 h-3.5 cursor-pointer"
          />
        </label>
      </div>

      {error && (
        <div className="mb-3 px-2.5 py-2 rounded-[var(--radius-sm)] bg-red-500/10 border border-red-500/25 text-[11px] text-red-300 leading-snug">
          {error}
        </div>
      )}

      {/* Primary CTA */}
      <button
        type="button"
        onClick={handleStart}
        className="w-full py-2 px-3 rounded-[var(--radius-md)] bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-[var(--color-accent-ink)] text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2"
      >
        <span className="w-2 h-2 rounded-full bg-[var(--color-record)]" />
        {mode === 'region' ? 'Select Area & Record' : 'Start Recording'}
      </button>
    </div>
  );
}
