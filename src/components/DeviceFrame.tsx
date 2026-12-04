import React from 'react';
import type { DeviceType } from '../store/studioStore';

interface DeviceFrameProps {
  device: DeviceType;
  videoUrl: string | null;
  borderRadius: number;
  shadowIntensity: number;
  isPlaying: boolean;
  muted?: boolean;
  videoRef?: (el: HTMLVideoElement | null) => void;
}

export const DEVICE_LABELS: Record<DeviceType, string> = {
  'mac-desktop': 'Mac Studio Display',
  'macbook-pro': 'MacBook Pro',
  'windows-laptop': 'Windows Laptop',
  'ipad-pro': 'iPad Pro',
  'iphone-17-pro-max': 'iPhone 17 Pro Max',
  'android-flagship': 'Android Flagship',
  'full-screen': 'Full Screen',
  none: 'Frameless',
};

export const DeviceFrame: React.FC<DeviceFrameProps> = ({
  device,
  videoUrl,
  borderRadius,
  shadowIntensity,
  isPlaying,
  muted = false,
  videoRef,
}) => {
  const shadowStyle = `0 ${Math.round(shadowIntensity * 0.4)}px ${Math.round(
    shadowIntensity * 1.1,
  )}px rgba(0, 0, 0, ${(shadowIntensity / 100) * 0.8})`;

  const renderVideo = (innerRadius: number) => {
    if (!videoUrl) {
      return (
        <div
          className="w-full h-full bg-[#090b10] flex flex-col items-center justify-center text-[var(--color-text-muted)] p-4 text-center"
          style={{ borderRadius: innerRadius }}
        >
          <span className="text-xs font-medium text-[var(--color-text-secondary)]">
            {DEVICE_LABELS[device]}
          </span>
          <span className="text-[11px] mt-1">Record or assign a clip</span>
        </div>
      );
    }

    return (
      <video
        ref={videoRef}
        src={videoUrl}
        preload="auto"
        loop
        muted={muted}
        playsInline
        autoPlay={isPlaying}
        className="w-full h-full object-contain bg-black block"
        style={{ borderRadius: innerRadius }}
      />
    );
  };

  if (device === 'iphone-17-pro-max') {
    return (
      <div
        className="relative flex flex-col items-center w-[clamp(145px,18vw,185px)] max-h-[92%] shrink-0"
        style={{
          aspectRatio: '9 / 19.5',
          padding: 'clamp(5px, 1vw, 8px)',
          borderRadius: 'clamp(18px, 2.5vw, 34px)',
          background: 'linear-gradient(145deg, #4b4d56 0%, #1c1d22 45%, #34363e 100%)',
          boxShadow: `${shadowStyle}, inset 0 0 0 2px rgba(255,255,255,0.22), inset 0 0 0 4px #0a0a0c`,
        }}
      >
        {/* Side Buttons */}
        <div className="absolute -left-[3px] top-[22%] w-[3px] h-[10%] rounded-l bg-[#52545e]" />
        <div className="absolute -left-[3px] top-[35%] w-[3px] h-[10%] rounded-l bg-[#52545e]" />
        <div className="absolute -right-[3px] top-[28%] w-[3px] h-[14%] rounded-r bg-[#52545e]" />

        {/* Dynamic Island */}
        <div
          className="absolute top-[11px] left-1/2 -translate-x-1/2 z-10 bg-black rounded-full flex items-center justify-end pr-1.5 border border-white/10"
          style={{ width: '28%', height: '11px' }}
        >
          <span className="w-[4px] h-[4px] rounded-full bg-[#1e293b]" />
        </div>
        <div className="w-full h-full overflow-hidden rounded-[clamp(14px,2vw,26px)] bg-black">
          {renderVideo(26)}
        </div>
      </div>
    );
  }

  if (device === 'android-flagship') {
    return (
      <div
        className="relative flex flex-col items-center w-[clamp(145px,18vw,185px)] max-h-[92%] shrink-0"
        style={{
          aspectRatio: '9 / 19.5',
          padding: 'clamp(4px, 0.8vw, 7px)',
          borderRadius: 'clamp(10px, 1.4vw, 18px)',
          background: 'linear-gradient(145deg, #3f424a 0%, #18191e 50%, #2d3038 100%)',
          boxShadow: `${shadowStyle}, inset 0 0 0 1.5px rgba(255,255,255,0.2), inset 0 0 0 3px #09090b`,
        }}
      >
        {/* Side Buttons (Right side: volume + power) */}
        <div className="absolute -right-[3px] top-[20%] w-[3px] h-[13%] rounded-r bg-[#4a4d57]" />
        <div className="absolute -right-[3px] top-[37%] w-[3px] h-[8%] rounded-r bg-[#4a4d57]" />

        {/* Punch-hole Front Camera */}
        <div
          className="absolute top-[10px] left-1/2 -translate-x-1/2 z-10 bg-[#050507] rounded-full border border-white/15"
          style={{ width: '8px', height: '8px' }}
        />
        <div className="w-full h-full overflow-hidden rounded-[clamp(7px,1vw,12px)] bg-black">
          {renderVideo(12)}
        </div>
      </div>
    );
  }

  if (device === 'ipad-pro') {
    return (
      <div
        className="relative w-full max-w-[340px] min-w-0 shrink"
        style={{
          aspectRatio: '4 / 3',
          padding: 'clamp(7px, 1.4vw, 12px)',
          borderRadius: 'clamp(12px, 2vw, 22px)',
          background: 'linear-gradient(145deg, #3a3d46 0%, #16181f 100%)',
          boxShadow: `${shadowStyle}, inset 0 0 0 1.5px rgba(255,255,255,0.18), inset 0 0 0 4px #09090b`,
        }}
      >
        <div className="absolute top-1/2 left-[5px] -translate-y-1/2 w-[3px] h-[3px] rounded-full bg-[#1e293b]" />
        <div className="w-full h-full overflow-hidden rounded-[clamp(8px,1.2vw,12px)] bg-black">
          {renderVideo(12)}
        </div>
      </div>
    );
  }

  if (device === 'macbook-pro') {
    return (
      <div className="flex flex-col items-center w-full max-w-[480px] min-w-0 shrink">
        <div
          className="relative w-full"
          style={{
            aspectRatio: '16 / 10',
            padding: 'clamp(6px, 1.2vw, 10px)',
            borderRadius: '14px 14px 4px 4px',
            background: '#0c0d11',
            boxShadow: `${shadowStyle}, inset 0 0 0 1.5px rgba(255,255,255,0.2)`,
          }}
        >
          {/* Notch + camera */}
          <div
            className="absolute top-[7px] left-1/2 -translate-x-1/2 z-10 bg-[#0c0d11] rounded-b-md flex items-center justify-center"
            style={{ width: '13%', height: '9px' }}
          >
            <span className="w-[3px] h-[3px] rounded-full bg-[#1e293b]" />
          </div>
          <div className="w-full h-full overflow-hidden rounded-[6px] bg-black">
            {renderVideo(6)}
          </div>
        </div>
        {/* Space-black aluminum base with thumb notch */}
        <div
          className="relative w-[108%] h-[10px] rounded-b-lg flex justify-center"
          style={{
            background: 'linear-gradient(180deg, #525663 0%, #272a33 55%, #17191f 100%)',
            boxShadow: '0 8px 18px rgba(0,0,0,0.55)',
          }}
        >
          <div className="w-[14%] h-[3px] rounded-b bg-[#111217]" />
        </div>
      </div>
    );
  }

  if (device === 'windows-laptop') {
    return (
      <div className="flex flex-col items-center w-full max-w-[480px] min-w-0 shrink">
        <div
          className="relative w-full"
          style={{
            aspectRatio: '16 / 9.5',
            padding: 'clamp(5px, 1vw, 8px)',
            borderRadius: '10px 10px 2px 2px',
            background: '#111318',
            boxShadow: `${shadowStyle}, inset 0 0 0 1.5px rgba(203,213,225,0.28)`,
          }}
        >
          {/* Top bezel webcam */}
          <div className="absolute top-[3px] left-1/2 -translate-x-1/2 w-[4px] h-[4px] rounded-full bg-[#334155]" />
          <div className="w-full h-full overflow-hidden rounded-[4px] bg-black">
            {renderVideo(4)}
          </div>
        </div>
        {/* Brushed silver-graphite Windows laptop deck */}
        <div
          className="w-[106%] h-[9px] rounded-b-md"
          style={{
            background: 'linear-gradient(180deg, #cbd5e1 0%, #64748b 45%, #334155 100%)',
            boxShadow: '0 8px 18px rgba(0,0,0,0.5)',
          }}
        />
      </div>
    );
  }

  if (device === 'mac-desktop') {
    return (
      <div className="flex flex-col items-center w-full max-w-[540px] min-w-0 shrink">
        <div
          className="relative w-full"
          style={{
            aspectRatio: '16 / 9.5',
            padding: 'clamp(7px, 1.4vw, 12px)',
            borderRadius: 'clamp(10px, 1.6vw, 16px)',
            background: '#0b0c10',
            boxShadow: `${shadowStyle}, inset 0 0 0 2px rgba(203,213,225,0.24)`,
          }}
        >
          <div className="absolute top-[5px] left-1/2 -translate-x-1/2 w-[4px] h-[4px] rounded-full bg-[#1e293b]" />
          <div className="w-full h-full overflow-hidden rounded-[6px] bg-black">
            {renderVideo(6)}
          </div>
        </div>
        {/* Anodized aluminum Studio Display stand */}
        <div
          className="w-[14%] h-[22px]"
          style={{
            background: 'linear-gradient(90deg, #64748b 0%, #cbd5e1 50%, #475569 100%)',
          }}
        />
        <div
          className="w-[32%] h-[5px] rounded-full"
          style={{
            background: 'linear-gradient(180deg, #cbd5e1 0%, #475569 100%)',
            boxShadow: '0 6px 12px rgba(0,0,0,0.5)',
          }}
        />
      </div>
    );
  }

  if (device === 'full-screen') {
    return <div className="w-full h-full overflow-hidden bg-black">{renderVideo(0)}</div>;
  }

  // Frameless
  return (
    <div
      className="overflow-hidden w-full max-w-[540px] min-w-0 shrink"
      style={{
        aspectRatio: '16 / 9',
        borderRadius: `${borderRadius}px`,
        boxShadow: shadowStyle,
      }}
    >
      {renderVideo(borderRadius)}
    </div>
  );
};
