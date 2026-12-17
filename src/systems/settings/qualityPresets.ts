import { GraphicsSettings, QualityPreset } from '../../game/core/types';

export const QUALITY_PRESET_CONFIGS: Record<QualityPreset, GraphicsSettings> = {
  LOW: {
    preset: 'LOW',
    renderResolution: 0.75,
    shadows: 'off',
    reflections: 'environment',
    postProcessing: false,
    particles: 'low',
    environmentDetail: 'low',
    textureQuality: 'low',
  },
  MEDIUM: {
    preset: 'MEDIUM',
    renderResolution: 0.9,
    shadows: 'low',
    reflections: 'environment',
    postProcessing: false,
    particles: 'medium',
    environmentDetail: 'medium',
    textureQuality: 'medium',
  },
  HIGH: {
    preset: 'HIGH',
    renderResolution: 1.0,
    shadows: 'medium',
    reflections: 'studio_enhanced',
    postProcessing: true,
    particles: 'high',
    environmentDetail: 'high',
    textureQuality: 'high',
  },
  ULTRA: {
    preset: 'ULTRA',
    renderResolution: 1.25,
    shadows: 'high',
    reflections: 'studio_enhanced',
    postProcessing: true,
    particles: 'high',
    environmentDetail: 'high',
    textureQuality: 'high',
  },
};

export function getPresetGraphicsSettings(preset: QualityPreset): GraphicsSettings {
  return { ...QUALITY_PRESET_CONFIGS[preset] };
}

export function getShadowMapResolution(shadows: GraphicsSettings['shadows']): number {
  switch (shadows) {
    case 'high':
      return 2048;
    case 'medium':
      return 1024;
    case 'low':
      return 512;
    default:
      return 0;
  }
}
