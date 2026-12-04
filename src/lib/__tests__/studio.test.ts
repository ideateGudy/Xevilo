import { describe, expect, it } from 'vitest';
import { getCanvasDimensions } from '../exporter';
import { useStudioStore } from '../../store/studioStore';

describe('getCanvasDimensions', () => {
  it('computes 16:9 dimensions for 1080p and 4k', () => {
    expect(getCanvasDimensions('16:9', '1080p')).toEqual({ width: 1920, height: 1080 });
    expect(getCanvasDimensions('16:9', '4k')).toEqual({ width: 3840, height: 2160 });
  });

  it('computes 9:16 TikTok dimensions', () => {
    expect(getCanvasDimensions('9:16', '1080p')).toEqual({ width: 608, height: 1080 });
  });

  it('computes 1:1 square dimensions', () => {
    expect(getCanvasDimensions('1:1', '720p')).toEqual({ width: 720, height: 720 });
  });
});

describe('useStudioStore', () => {
  it('caps device slots at 3 and prevents removing the last slot', () => {
    const store = useStudioStore.getState();
    expect(store.slots.length).toBe(1);
    store.addSlot('iphone-17-pro-max');
    store.addSlot('ipad-pro');
    store.addSlot('macbook-pro');
    expect(useStudioStore.getState().slots.length).toBe(3);

    const firstId = useStudioStore.getState().slots[0]!.id;
    store.removeSlot(firstId);
    expect(useStudioStore.getState().slots.length).toBe(2);
  });
});
