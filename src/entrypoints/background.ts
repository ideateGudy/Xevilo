export interface CaptureConfig {
  mode: 'region' | 'tab' | 'window' | 'screen';
  micAudio: boolean;
  systemAudio: boolean;
  cropRegion?: {
    x: number;
    y: number;
    width: number;
    height: number;
    devicePixelRatio: number;
  };
}

let activeRecordingTabId: number | null = null;

async function ensureOffscreenDocument() {
  const offscreenUrl = chrome.runtime.getURL('/offscreen.html');
  const contexts = await chrome.runtime.getContexts({
    contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
    documentUrls: [offscreenUrl],
  });
  if (contexts.length > 0) return;

  await chrome.offscreen.createDocument({
    url: '/offscreen.html',
    reasons: [chrome.offscreen.Reason.USER_MEDIA],
    justification: 'Record active Chrome tab or custom cropped region without share dialog.',
  });
}

async function setRecordingBadge(active: boolean) {
  if (active) {
    await chrome.storage.local.set({ isRecording: true, recordingStartedAt: Date.now() });
    await chrome.action.setBadgeText({ text: 'REC' });
    await chrome.action.setBadgeBackgroundColor({ color: '#dc2626' });
  } else {
    await chrome.storage.local.set({ isRecording: false });
    await chrome.action.setBadgeText({ text: '' });
  }
}

async function beginSilentTabCapture(
  tabId: number,
  micAudio: boolean,
  systemAudio: boolean,
  cropRegion?: CaptureConfig['cropRegion'],
) {
  const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tabId });
  await ensureOffscreenDocument();
  activeRecordingTabId = tabId;
  await setRecordingBadge(true);

  const resp = await chrome.runtime.sendMessage({
    type: 'OFFSCREEN_START_CAPTURE',
    streamId,
    micAudio,
    systemAudio,
    cropRegion,
  });
  if (!resp?.ok) {
    await setRecordingBadge(false);
    throw new Error(resp?.error || 'Failed to start offscreen capture');
  }
}

export default defineBackground(() => {
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type === 'OPEN_STUDIO') {
      const config = message.config as CaptureConfig | undefined;
      const returnTabId = message.returnTabId as number | undefined;
      if (config) {
        chrome.storage.local.set({ pendingCapture: config, returnTabId: returnTabId ?? null }).then(() => {
          chrome.tabs.create({ url: chrome.runtime.getURL('/studio.html') });
          sendResponse({ ok: true });
        });
      } else {
        chrome.tabs.create({ url: chrome.runtime.getURL('/studio.html') });
        sendResponse({ ok: true });
      }
      return true;
    }

    if (message?.type === 'RETURN_TO_TAB') {
      const tabId = message.tabId as number | undefined;
      void setRecordingBadge(true);
      if (tabId) {
        chrome.tabs.update(tabId, { active: true }).catch(() => {});
      }
      sendResponse({ ok: true });
      return true;
    }

    if (message?.type === 'FOCUS_STUDIO_TAB') {
      void setRecordingBadge(false);
      if (sender.tab?.id) {
        chrome.tabs.update(sender.tab.id, { active: true }).catch(() => {});
      }
      sendResponse({ ok: true });
      return true;
    }

    if (message?.type === 'START_DESKTOP_CAPTURE') {
      const { mode, micAudio, systemAudio } = message as {
        mode: 'screen' | 'window';
        micAudio: boolean;
        systemAudio: boolean;
      };
      chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
        const sources: chrome.desktopCapture.DesktopCaptureSourceType[] =
          mode === 'screen' ? ['screen'] : ['window'];
        // Omit `tab` so the streamId is scoped to the extension origin (offscreen.html)
        chrome.desktopCapture.chooseDesktopMedia(sources, async (streamId) => {
          if (!streamId) {
            sendResponse({ ok: false, error: 'Cancelled' });
            return;
          }
          await ensureOffscreenDocument();
          if (tab?.id) activeRecordingTabId = tab.id;
          await setRecordingBadge(true);
          const resp = await chrome.runtime.sendMessage({
            type: 'OFFSCREEN_START_CAPTURE',
            streamId,
            sourceType: 'desktop',
            micAudio,
            systemAudio,
          });
          if (!resp?.ok) {
            await setRecordingBadge(false);
            sendResponse({ ok: false, error: resp?.error || 'Capture failed' });
            return;
          }
          sendResponse({ ok: true });
        });
      });
      return true;
    }

    if (message?.type === 'START_TAB_CAPTURE') {
      const { tabId, micAudio, systemAudio } = message as {
        tabId: number;
        micAudio: boolean;
        systemAudio: boolean;
      };
      void beginSilentTabCapture(tabId, micAudio, systemAudio)
        .then(() => sendResponse({ ok: true }))
        .catch((err) => sendResponse({ ok: false, error: String(err) }));
      return true;
    }

    if (message?.type === 'REGION_SELECTED') {
      const tabId = sender.tab?.id;
      if (!tabId) {
        sendResponse({ ok: false, error: 'Missing active tab ID' });
        return true;
      }
      void beginSilentTabCapture(
        tabId,
        Boolean(message.micAudio),
        Boolean(message.systemAudio),
        message.cropRegion,
      )
        .then(() => sendResponse({ ok: true }))
        .catch((err) => sendResponse({ ok: false, error: String(err) }));
      return true;
    }

    if (message?.type === 'STOP_TAB_CAPTURE') {
      activeRecordingTabId = null;
      void setRecordingBadge(false);
      chrome.runtime.sendMessage({ type: 'OFFSCREEN_STOP_CAPTURE' }).catch(() => {});
      chrome.runtime.sendMessage({ type: 'STUDIO_STOP_CAPTURE' }).catch(() => {});
      sendResponse({ ok: true });
      return true;
    }

    if (message?.type === 'OFFSCREEN_RECORDING_SAVED') {
      const recordingId = message.recordingId as string;
      chrome.tabs.create({
        url: chrome.runtime.getURL(`/studio.html?recordingId=${encodeURIComponent(recordingId)}`),
      });
      sendResponse({ ok: true });
      return true;
    }

    return false;
  });
});
