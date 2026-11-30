import { beforeEach, describe, expect, it } from 'vitest';
import { gfxStore, sanitize, applyPreset, DEFAULTS } from './gfx/settings';
import { CAMERA_DIST, clampDist, loadCamera } from './camera-view';

describe('camera comfort', () => {
  beforeEach(() => { localStorage.clear(); gfxStore.reset(); });
  it('starts with reduced motion, including legacy saves', () => {
    expect(sanitize({ preset: 'high' }).reducedMotion).toBe(true);
  });
  it('persists the choice when changing graphics presets', () => {
    gfxStore.set({ reducedMotion: false });
    gfxStore.set({ preset: 'ultra' });
    gfxStore.reset();
    expect(gfxStore.get().reducedMotion).toBe(false);
  });
  it('starts farther away and permits more distance', () => {
    expect(loadCamera().distance).toBe(6.5);
    expect(clampDist(100)).toBe(12);
    expect(CAMERA_DIST.def).toBeGreaterThan(5);
  });
  it('widens the view and bounds extreme saved values', () => {
    expect(sanitize({}).fieldOfView).toBe(85);
    expect(sanitize({ fieldOfView: 900 }).fieldOfView).toBe(100);
    expect(sanitize({ fieldOfView: 0 }).fieldOfView).toBe(70);
  });
  it('mobile low quality avoids bloom and medium avoids an extra reflection render', () => {
    expect(applyPreset(DEFAULTS, 'low').bloom).toBe(0);
    expect(applyPreset(DEFAULTS, 'medium').reflectionQuality).toBe(0);
  });
});
