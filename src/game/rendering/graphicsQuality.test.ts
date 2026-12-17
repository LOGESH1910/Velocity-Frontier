import test from 'node:test';
import assert from 'node:assert/strict';
import { getPresetGraphicsSettings } from '../../systems/settings/qualityPresets';
import { SettingsManager, sanitizeSettings } from '../../systems/settings/SettingsManager';
import {
  WEATHER_CATALOG,
  getWeatherAtmosphereParams,
  resolveQualityProfile,
} from './GraphicsQualityManager';

test('all 6 weather presets produce valid physical lighting and wetness parameters', () => {
  assert.equal(WEATHER_CATALOG.length, 6);

  const dry = getWeatherAtmosphereParams('clear_sunset');
  const heavyRain = getWeatherAtmosphereParams('heavy_rain');
  const night = getWeatherAtmosphereParams('night');

  assert.equal(dry.asphaltWetness, 0);
  assert.equal(dry.rainIntensity, 0);

  assert.equal(heavyRain.asphaltWetness, 1);
  assert.equal(heavyRain.rainIntensity, 1);
  assert.ok(heavyRain.puddleCoverage > 0.7);
  assert.ok(heavyRain.headlightBeamStrength > 0.8);

  assert.equal(night.headlightBeamStrength, 1);
  assert.ok(night.gantryGlowMultiplier >= 1.8);
});

test('resolveQualityProfile scales SSAO, probes, shadows, and bloom cleanly per tier & WebGL capability', () => {
  const low = resolveQualityProfile(getPresetGraphicsSettings('LOW'), false, false);
  const high = resolveQualityProfile(getPresetGraphicsSettings('HIGH'), false, false);
  const ultra = resolveQualityProfile(getPresetGraphicsSettings('ULTRA'), false, false);
  const ultraSoftGl = resolveQualityProfile(getPresetGraphicsSettings('ULTRA'), true, false);
  const ultraMobile = resolveQualityProfile(getPresetGraphicsSettings('ULTRA'), false, true);

  assert.equal(low.shadowsEnabled, false);
  assert.equal(low.postProcessingEnabled, false);

  assert.equal(high.shadowsEnabled, true);
  assert.equal(high.postProcessingEnabled, true);
  assert.equal(high.ssaoEnabled, false);

  assert.equal(ultra.ssaoEnabled, true);
  assert.equal(ultra.dynamicProbeEnabled, true);
  assert.equal(ultra.shadowMapSize, 2048);

  // Software WebGL never activates multi-pass shadow/composer/probes
  assert.equal(ultraSoftGl.shadowsEnabled, false);
  assert.equal(ultraSoftGl.postProcessingEnabled, false);
  assert.equal(ultraSoftGl.dynamicProbeEnabled, false);

  // Mobile GPU caps heavy SSAO & probe overhead while keeping shadows and bloom
  assert.equal(ultraMobile.ssaoEnabled, false);
  assert.equal(ultraMobile.dynamicProbeEnabled, false);
  assert.ok(ultraMobile.shadowMapSize <= 1024);
});

test('SettingsManager synchronizes weatherPreset and showcaseAtmosphere cleanly', () => {
  const mgr = new SettingsManager();
  assert.equal(mgr.getSettings().weatherPreset, 'clear_sunset');

  mgr.updateGeneral({ weatherPreset: 'heavy_rain' });
  assert.equal(mgr.getSettings().weatherPreset, 'heavy_rain');
  assert.equal(mgr.getSettings().showcaseAtmosphere, 'sunset');

  mgr.updateGeneral({ weatherPreset: 'night' });
  assert.equal(mgr.getSettings().showcaseAtmosphere, 'night');

  mgr.updateGeneral({ showcaseAtmosphere: 'sunset' });
  assert.equal(mgr.getSettings().weatherPreset, 'clear_sunset');

  const sanitized = sanitizeSettings({ showcaseAtmosphere: 'night' });
  assert.equal(sanitized.weatherPreset, 'night');
});
