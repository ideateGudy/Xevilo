import { create } from 'zustand';

export type DeviceType =
  | 'mac-desktop'
  | 'macbook-pro'
  | 'windows-laptop'
  | 'ipad-pro'
  | 'iphone-17-pro-max'
  | 'android-flagship'
  | 'full-screen'
  | 'none';
export type AspectRatio = '16:9' | '1:1' | '9:16';
export type ExportResolution = '720p' | '1080p' | '2k' | '4k';
export type BackgroundType = 'solid' | 'gradient' | 'transparent' | 'custom';

export interface DeviceSlot {
  id: string;
  device: DeviceType;
  recordingId: string | null;
  label: string;
}

export interface StudioState {
  slots: DeviceSlot[];
  aspectRatio: AspectRatio;
  resolution: ExportResolution;
  backgroundType: BackgroundType;
  backgroundColor: string;
  backgroundGradient: string;
  customBackgroundUrl: string | null;
  padding: number;
  borderRadius: number;
  shadowIntensity: number;
  deviceGap: number;
  isPlaying: boolean;

  addSlot: (device: DeviceType, recordingId?: string | null) => void;
  removeSlot: (id: string) => void;
  updateSlotDevice: (id: string, device: DeviceType) => void;
  assignRecordingToSlot: (id: string, recordingId: string | null) => void;
  setAspectRatio: (ratio: AspectRatio) => void;
  setResolution: (res: ExportResolution) => void;
  setBackgroundType: (type: BackgroundType) => void;
  setBackgroundColor: (color: string) => void;
  setBackgroundGradient: (gradient: string) => void;
  setCustomBackgroundUrl: (url: string | null) => void;
  setPadding: (padding: number) => void;
  setBorderRadius: (radius: number) => void;
  setShadowIntensity: (shadow: number) => void;
  setDeviceGap: (gap: number) => void;
  setIsPlaying: (playing: boolean) => void;
}

export const useStudioStore = create<StudioState>((set) => ({
  slots: [
    {
      id: 'slot-1',
      device: 'mac-desktop',
      recordingId: null,
      label: 'Primary Display',
    },
  ],
  aspectRatio: '16:9',
  resolution: '1080p',
  backgroundType: 'gradient',
  backgroundColor: '#0b0d12',
  backgroundGradient: 'linear-gradient(135deg, #1e1b4b 0%, #0f172a 50%, #312e81 100%)',
  customBackgroundUrl: null,
  padding: 48,
  borderRadius: 16,
  shadowIntensity: 60,
  deviceGap: 32,
  isPlaying: false,

  addSlot: (device, recordingId = null) =>
    set((state) => {
      if (state.slots.length >= 3) return state;
      const id = `slot-${Date.now()}`;
      return {
        slots: [
          ...state.slots,
          { id, device, recordingId, label: `Device ${state.slots.length + 1}` },
        ],
      };
    }),
  removeSlot: (id) =>
    set((state) => ({
      slots: state.slots.length > 1 ? state.slots.filter((s) => s.id !== id) : state.slots,
    })),
  updateSlotDevice: (id, device) =>
    set((state) => ({
      slots: state.slots.map((s) => (s.id === id ? { ...s, device } : s)),
    })),
  assignRecordingToSlot: (id, recordingId) =>
    set((state) => ({
      slots: state.slots.map((s) => (s.id === id ? { ...s, recordingId } : s)),
    })),
  setAspectRatio: (aspectRatio) => set({ aspectRatio }),
  setResolution: (resolution) => set({ resolution }),
  setBackgroundType: (backgroundType) => set({ backgroundType }),
  setBackgroundColor: (backgroundColor) => set({ backgroundColor }),
  setBackgroundGradient: (backgroundGradient) => set({ backgroundGradient }),
  setCustomBackgroundUrl: (customBackgroundUrl) => set({ customBackgroundUrl }),
  setPadding: (padding) => set({ padding }),
  setBorderRadius: (borderRadius) => set({ borderRadius }),
  setShadowIntensity: (shadowIntensity) => set({ shadowIntensity }),
  setDeviceGap: (deviceGap) => set({ deviceGap }),
  setIsPlaying: (isPlaying) => set({ isPlaying }),
}));
