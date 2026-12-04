export default defineContentScript({
  matches: ['<all_urls>'],
  main() {
    let overlay: HTMLDivElement | null = null;
    let hud: HTMLDivElement | null = null;
    let hudTimer: number | null = null;

    const cleanup = () => {
      overlay?.remove();
      overlay = null;
      window.removeEventListener('keydown', onKeyDown);
    };

    const removeHud = () => {
      if (hudTimer !== null) {
        window.clearInterval(hudTimer);
        hudTimer = null;
      }
      hud?.remove();
      hud = null;
    };

    const showHud = () => {
      removeHud();
      hud = document.createElement('div');
      Object.assign(hud.style, {
        position: 'fixed',
        bottom: '20px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: '2147483647',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        padding: '8px 14px',
        borderRadius: '999px',
        background: '#111113',
        color: '#fafafa',
        border: '1px solid rgba(255,255,255,0.16)',
        boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
        fontFamily: 'Inter, system-ui, sans-serif',
        fontSize: '12px',
      });

      const dot = document.createElement('span');
      Object.assign(dot.style, {
        width: '8px',
        height: '8px',
        borderRadius: '999px',
        background: '#dc2626',
      });

      const timeEl = document.createElement('span');
      timeEl.style.fontFamily = 'JetBrains Mono, monospace';
      timeEl.textContent = '00:00';
      const started = Date.now();
      hudTimer = window.setInterval(() => {
        const sec = Math.floor((Date.now() - started) / 1000);
        const mm = String(Math.floor(sec / 60)).padStart(2, '0');
        const ss = String(sec % 60).padStart(2, '0');
        timeEl.textContent = `${mm}:${ss}`;
      }, 500);

      const stopBtn = document.createElement('button');
      stopBtn.textContent = 'Stop';
      Object.assign(stopBtn.style, {
        background: '#dc2626',
        color: '#ffffff',
        border: 'none',
        borderRadius: '999px',
        padding: '4px 12px',
        fontSize: '12px',
        fontWeight: '600',
        cursor: 'pointer',
      });
      stopBtn.onclick = () => {
        removeHud();
        chrome.runtime.sendMessage({ type: 'STOP_TAB_CAPTURE' });
      };

      hud.append(dot, timeEl, stopBtn);
      document.documentElement.appendChild(hud);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cleanup();
    };

    chrome.runtime.onMessage.addListener((message) => {
      if (message?.type === 'SHOW_RECORDING_HUD') {
        showHud();
        return;
      }
      if (message?.type === 'HIDE_RECORDING_HUD') {
        removeHud();
        return;
      }
      if (message?.type !== 'START_REGION_SELECT') return;
      cleanup();

      const { micAudio, systemAudio } = message;

      overlay = document.createElement('div');
      overlay.id = 'xevilo-region-overlay';
      Object.assign(overlay.style, {
        position: 'fixed',
        inset: '0',
        zIndex: '2147483647',
        background: 'rgba(11, 13, 18, 0.55)',
        cursor: 'crosshair',
        userSelect: 'none',
      });

      const hint = document.createElement('div');
      hint.textContent = 'Drag to select recording area • Press Esc to cancel';
      Object.assign(hint.style, {
        position: 'fixed',
        top: '20px',
        left: '50%',
        transform: 'translateX(-50%)',
        padding: '8px 16px',
        borderRadius: '999px',
        background: '#131620',
        color: '#f8fafc',
        fontFamily: 'Inter, system-ui, sans-serif',
        fontSize: '13px',
        fontWeight: '500',
        border: '1px solid rgba(255,255,255,0.16)',
        boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
        pointerEvents: 'none',
      });
      overlay.appendChild(hint);

      const box = document.createElement('div');
      Object.assign(box.style, {
        position: 'fixed',
        border: '2px solid #6366f1',
        background: 'rgba(99, 102, 241, 0.12)',
        borderRadius: '6px',
        display: 'none',
        pointerEvents: 'none',
      });

      const badge = document.createElement('div');
      Object.assign(badge.style, {
        position: 'absolute',
        bottom: '-28px',
        left: '0',
        padding: '2px 8px',
        borderRadius: '4px',
        background: '#6366f1',
        color: '#fff',
        fontFamily: 'JetBrains Mono, monospace',
        fontSize: '11px',
        whiteSpace: 'nowrap',
      });
      box.appendChild(badge);
      overlay.appendChild(box);

      let startX = 0;
      let startY = 0;
      let dragging = false;

      overlay.addEventListener('mousedown', (e) => {
        dragging = true;
        startX = e.clientX;
        startY = e.clientY;
        box.style.display = 'block';
        box.style.left = `${startX}px`;
        box.style.top = `${startY}px`;
        box.style.width = '0px';
        box.style.height = '0px';
      });

      overlay.addEventListener('mousemove', (e) => {
        if (!dragging) return;
        const x = Math.min(startX, e.clientX);
        const y = Math.min(startY, e.clientY);
        const w = Math.abs(e.clientX - startX);
        const h = Math.abs(e.clientY - startY);
        box.style.left = `${x}px`;
        box.style.top = `${y}px`;
        box.style.width = `${w}px`;
        box.style.height = `${h}px`;
        badge.textContent = `${Math.round(w)} × ${Math.round(h)}`;
      });

      overlay.addEventListener('mouseup', (e) => {
        if (!dragging) return;
        dragging = false;
        const x = Math.min(startX, e.clientX);
        const y = Math.min(startY, e.clientY);
        const width = Math.abs(e.clientX - startX);
        const height = Math.abs(e.clientY - startY);
        cleanup();

        if (width < 40 || height < 40) return;

        chrome.runtime.sendMessage({
          type: 'REGION_SELECTED',
          micAudio,
          systemAudio,
          cropRegion: {
            x: Math.round(x),
            y: Math.round(y),
            width: Math.round(width),
            height: Math.round(height),
            devicePixelRatio: window.devicePixelRatio || 1,
          },
        });
      });

      window.addEventListener('keydown', onKeyDown);
      document.documentElement.appendChild(overlay);
    });
  },
});
