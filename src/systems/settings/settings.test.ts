import test from 'node:test';
import assert from 'node:assert/strict';
import { SettingsManager, createDefaultSettings, sanitizeSettings } from './SettingsManager';
import { getShadowMapResolution } from './qualityPresets';

test('SettingsManager switches quality presets cleanly and updates dependent properties', () => {
  const mgr = new SettingsManager();
  assert.equal(mgr.getSettings().graphics.preset, 'HIGH');
  assert.equal(mgr.getSettings().graphics.postProcessing, true);

  const ultra = mgr.applyQualityPreset('ULTRA');
  assert.equal(ultra.graphics.preset, 'ULTRA');
  assert.equal(ultra.graphics.renderResolution, 1.25);
  assert.equal(getShadowMapResolution(ultra.graphics.shadows), 2048);

  const low = mgr.applyQualityPreset('LOW');
  assert.equal(low.graphics.preset, 'LOW');
  assert.equal(low.graphics.postProcessing, false);
  assert.equal(getShadowMapResolution(low.graphics.shadows), 0);
});

test('sanitizeSettings clamps out-of-range volumes and renderResolution values', () => {
  const defaults = createDefaultSettings();
  const sanitized = sanitizeSettings({
    graphics: {
      ...defaults.graphics,
      renderResolution: 4.5,
    },
    audio: {
      ...defaults.audio,
      masterVolume: 2.0,
      sfxVolume: -0.4,
      muted: true,
    },
  });

  assert.equal(sanitized.graphics.renderResolution, 1.5);
  assert.equal(sanitized.audio.masterVolume, 1.0);
  assert.equal(sanitized.audio.sfxVolume, 0);
  assert.equal(sanitized.audio.muted, true);
});
