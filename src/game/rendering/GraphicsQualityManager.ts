import {
  GraphicsQualityProfile,
  GraphicsSettings,
  WeatherPresetId,
} from '../core/types';

export interface WeatherMeta {
  id: WeatherPresetId;
  label: string;
  shortLabel: string;
  description: string;
  isNight: boolean;
  isRaining: boolean;
}

export interface WeatherAtmosphereParams {
  id: WeatherPresetId;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  sunGlow: string;
  sunDirection: [number, number, number];
  sunDiscIntensity: number;
  cloudDensity: number;
  cloudWarmth: number;
  fogColor: string;
  fogDensityShowcase: number;
  fogDensityRace: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  keyColor: string;
  keyIntensity: number;
  rimColor: string;
  rimIntensity: number;
  turntableSpotColor: string;
  turntableSpotIntensity: number;
  oceanDeepColor: string;
  oceanShallowColor: string;
  oceanWaveScale: number;
  oceanChop: number;
  asphaltWetness: number; // 0..1
  puddleCoverage: number; // 0..1
  rainIntensity: number; // 0..1
  windStrength: number; // 0..1
  volumetricSunStrength: number; // 0..1
  headlightBeamStrength: number; // 0..1
  exposure: number;
  bloomMultiplier: number;
  gantryGlowMultiplier: number;
  waterSprayColor: string;
}

export const WEATHER_CATALOG: WeatherMeta[] = [
  {
    id: 'clear_sunset',
    label: 'Clear Sunset',
    shortLabel: 'Sunset',
    description: 'Crisp maritime dusk with warm horizon glow and dry asphalt grip.',
    isNight: false,
    isRaining: false,
  },
  {
    id: 'golden_hour',
    label: 'Golden Hour',
    shortLabel: 'Golden',
    description: 'Low copper-amber sunbeams with intense ocean glint and atmospheric haze.',
    isNight: false,
    isRaining: false,
  },
  {
    id: 'cloudy',
    label: 'Coastal Overcast',
    shortLabel: 'Cloudy',
    description: 'Diffused storm-silver cloud deck with soft studio-grade reflections.',
    isNight: false,
    isRaining: false,
  },
  {
    id: 'light_rain',
    label: 'Light Rain',
    shortLabel: 'Drizzle',
    description: 'Slick damp tarmac, specular puddle reflections, and fine tire spray.',
    isNight: false,
    isRaining: true,
  },
  {
    id: 'heavy_rain',
    label: 'Heavy Coastal Squall',
    shortLabel: 'Storm',
    description: 'Dense angled rain, deep reflective puddles, tire wakes, and glowing beacons.',
    isNight: false,
    isRaining: true,
  },
  {
    id: 'night',
    label: 'Midnight Coast',
    shortLabel: 'Night',
    description: 'Moonlit ocean horizon, active projector headlights, and illuminated circuit gantries.',
    isNight: true,
    isRaining: false,
  },
];

export function getWeatherMeta(id: WeatherPresetId): WeatherMeta {
  return WEATHER_CATALOG.find((w) => w.id === id) ?? WEATHER_CATALOG[0];
}

export function getWeatherAtmosphereParams(id: WeatherPresetId): WeatherAtmosphereParams {
  switch (id) {
    case 'golden_hour':
      return {
        id,
        skyTop: '#162747',
        skyMid: '#375A7F',
        skyHorizon: '#FFAE5C',
        sunGlow: '#FF7D2E',
        sunDirection: [0.58, 0.09, -0.81],
        sunDiscIntensity: 1.25,
        cloudDensity: 0.28,
        cloudWarmth: 1.0,
        fogColor: '#485A74',
        fogDensityShowcase: 0.0036,
        fogDensityRace: 0.0018,
        hemiSky: '#FFD29E',
        hemiGround: '#242330',
        hemiIntensity: 0.88,
        keyColor: '#FFCA88',
        keyIntensity: 2.75,
        rimColor: '#58C4FF',
        rimIntensity: 1.45,
        turntableSpotColor: '#FFB85C',
        turntableSpotIntensity: 1.2,
        oceanDeepColor: '#0A5E6C',
        oceanShallowColor: '#1AA3A0',
        oceanWaveScale: 0.95,
        oceanChop: 0.36,
        asphaltWetness: 0.04,
        puddleCoverage: 0.0,
        rainIntensity: 0.0,
        windStrength: 0.35,
        volumetricSunStrength: 0.85,
        headlightBeamStrength: 0.22,
        exposure: 1.18,
        bloomMultiplier: 1.05,
        gantryGlowMultiplier: 0.95,
        waterSprayColor: '#D6E4F0',
      };
    case 'cloudy':
      return {
        id,
        skyTop: '#243142',
        skyMid: '#4A5D73',
        skyHorizon: '#98A8BA',
        sunGlow: '#C9D5E3',
        sunDirection: [0.32, 0.36, -0.87],
        sunDiscIntensity: 0.32,
        cloudDensity: 0.82,
        cloudWarmth: 0.15,
        fogColor: '#5B6C80',
        fogDensityShowcase: 0.0048,
        fogDensityRace: 0.0024,
        hemiSky: '#B6C7DA',
        hemiGround: '#1F2630',
        hemiIntensity: 0.98,
        keyColor: '#DCE6F2',
        keyIntensity: 1.55,
        rimColor: '#77B6EA',
        rimIntensity: 1.15,
        turntableSpotColor: '#00E5FF',
        turntableSpotIntensity: 1.15,
        oceanDeepColor: '#124658',
        oceanShallowColor: '#256F7D',
        oceanWaveScale: 1.15,
        oceanChop: 0.52,
        asphaltWetness: 0.24,
        puddleCoverage: 0.12,
        rainIntensity: 0.0,
        windStrength: 0.55,
        volumetricSunStrength: 0.12,
        headlightBeamStrength: 0.35,
        exposure: 1.08,
        bloomMultiplier: 0.85,
        gantryGlowMultiplier: 1.15,
        waterSprayColor: '#B8C8D8',
      };
    case 'light_rain':
      return {
        id,
        skyTop: '#1A283D',
        skyMid: '#344B66',
        skyHorizon: '#7A92AB',
        sunGlow: '#A3BED8',
        sunDirection: [0.25, 0.28, -0.92],
        sunDiscIntensity: 0.22,
        cloudDensity: 0.88,
        cloudWarmth: 0.08,
        fogColor: '#4D6178',
        fogDensityShowcase: 0.0052,
        fogDensityRace: 0.0028,
        hemiSky: '#9CB6D4',
        hemiGround: '#1E2836',
        hemiIntensity: 1.02,
        keyColor: '#CEE0F5',
        keyIntensity: 1.52,
        rimColor: '#4EC8F5',
        rimIntensity: 1.55,
        turntableSpotColor: '#00E5FF',
        turntableSpotIntensity: 1.65,
        oceanDeepColor: '#0D3648',
        oceanShallowColor: '#195E6D',
        oceanWaveScale: 1.35,
        oceanChop: 0.72,
        asphaltWetness: 0.76,
        puddleCoverage: 0.56,
        rainIntensity: 0.48,
        windStrength: 0.68,
        volumetricSunStrength: 0.05,
        headlightBeamStrength: 0.68,
        exposure: 1.09,
        bloomMultiplier: 1.18,
        gantryGlowMultiplier: 1.45,
        waterSprayColor: '#D6E8F7',
      };
    case 'heavy_rain':
      return {
        id,
        skyTop: '#111C2C',
        skyMid: '#24364E',
        skyHorizon: '#566E88',
        sunGlow: '#829CB8',
        sunDirection: [0.18, 0.24, -0.95],
        sunDiscIntensity: 0.14,
        cloudDensity: 0.96,
        cloudWarmth: 0.05,
        fogColor: '#364A61',
        fogDensityShowcase: 0.0064,
        fogDensityRace: 0.0036,
        hemiSky: '#87A2C2',
        hemiGround: '#1B2433',
        hemiIntensity: 1.04,
        keyColor: '#BAD0EB',
        keyIntensity: 1.38,
        rimColor: '#38E8FF',
        rimIntensity: 1.85,
        turntableSpotColor: '#00E5FF',
        turntableSpotIntensity: 2.05,
        oceanDeepColor: '#082A3B',
        oceanShallowColor: '#145063',
        oceanWaveScale: 1.65,
        oceanChop: 0.98,
        asphaltWetness: 1.0,
        puddleCoverage: 0.88,
        rainIntensity: 1.0,
        windStrength: 0.95,
        volumetricSunStrength: 0.0,
        headlightBeamStrength: 0.95,
        exposure: 1.07,
        bloomMultiplier: 1.35,
        gantryGlowMultiplier: 1.8,
        waterSprayColor: '#C8DFEF',
      };
    case 'night':
      return {
        id,
        skyTop: '#050A16',
        skyMid: '#0E1C38',
        skyHorizon: '#213B6E',
        sunGlow: '#8B5CF6',
        sunDirection: [-0.42, 0.22, -0.88],
        sunDiscIntensity: 0.28,
        cloudDensity: 0.34,
        cloudWarmth: 0.2,
        fogColor: '#0E1B36',
        fogDensityShowcase: 0.0048,
        fogDensityRace: 0.0024,
        hemiSky: '#4E76C4',
        hemiGround: '#121B2B',
        hemiIntensity: 0.9,
        keyColor: '#B5D3FF',
        keyIntensity: 2.05,
        rimColor: '#B36BFF',
        rimIntensity: 1.95,
        turntableSpotColor: '#00E5FF',
        turntableSpotIntensity: 2.15,
        oceanDeepColor: '#041C2B',
        oceanShallowColor: '#093B54',
        oceanWaveScale: 1.05,
        oceanChop: 0.45,
        asphaltWetness: 0.36,
        puddleCoverage: 0.16,
        rainIntensity: 0.0,
        windStrength: 0.32,
        volumetricSunStrength: 0.0,
        headlightBeamStrength: 1.0,
        exposure: 1.15,
        bloomMultiplier: 1.38,
        gantryGlowMultiplier: 2.0,
        waterSprayColor: '#9EC5E6',
      };
    case 'clear_sunset':
    default:
      return {
        id: 'clear_sunset',
        skyTop: '#0B162C',
        skyMid: '#193B5A',
        skyHorizon: '#F5A254',
        sunGlow: '#FF6A2B',
        sunDirection: [0.46, 0.12, -0.88],
        sunDiscIntensity: 1.0,
        cloudDensity: 0.22,
        cloudWarmth: 0.85,
        fogColor: '#284664',
        fogDensityShowcase: 0.0038,
        fogDensityRace: 0.0019,
        hemiSky: '#94CAFF',
        hemiGround: '#202A3A',
        hemiIntensity: 0.94,
        keyColor: '#FFE0B8',
        keyIntensity: 2.48,
        rimColor: '#4CC9F0',
        rimIntensity: 1.55,
        turntableSpotColor: '#00E5FF',
        turntableSpotIntensity: 1.3,
        oceanDeepColor: '#0A5E6C',
        oceanShallowColor: '#14979A',
        oceanWaveScale: 1.0,
        oceanChop: 0.42,
        asphaltWetness: 0.0,
        puddleCoverage: 0.0,
        rainIntensity: 0.0,
        windStrength: 0.3,
        volumetricSunStrength: 0.55,
        headlightBeamStrength: 0.25,
        exposure: 1.14,
        bloomMultiplier: 1.0,
        gantryGlowMultiplier: 1.0,
        waterSprayColor: '#D6E4F0',
      };
  }
}

export function resolveQualityProfile(
  graphics: GraphicsSettings,
  isSoftwareGl: boolean,
  isMobileViewport = false,
): GraphicsQualityProfile {
  const shadowSizeMap: Record<GraphicsSettings['shadows'], number> = {
    off: 0,
    low: 512,
    medium: 1024,
    high: 2048,
  };

  const rawShadowSize = shadowSizeMap[graphics.shadows];
  const particleMult =
    graphics.particles === 'low' ? 0.35 : graphics.particles === 'medium' ? 0.72 : 1.0;

  const isUltra = graphics.preset === 'ULTRA';
  const isHighOrAbove = graphics.preset === 'HIGH' || graphics.preset === 'ULTRA';

  const reflectionIntensity =
    graphics.reflections === 'off'
      ? 0.22
      : graphics.reflections === 'studio_enhanced'
        ? 1.25
        : 0.92;

  return {
    preset: graphics.preset,
    renderResolution: isSoftwareGl ? 0.8 : graphics.renderResolution,
    pixelRatioCap: isSoftwareGl ? 0.8 : isMobileViewport ? 1.5 : 2.0,
    shadowMapSize: isSoftwareGl ? 0 : isMobileViewport ? Math.min(1024, rawShadowSize) : rawShadowSize,
    shadowsEnabled: !isSoftwareGl && rawShadowSize > 0,
    reflectionIntensity,
    dynamicProbeEnabled:
      !isSoftwareGl &&
      !isMobileViewport &&
      graphics.reflections === 'studio_enhanced' &&
      isUltra,
    dynamicProbeSize: isUltra ? 128 : 64,
    postProcessingEnabled: !isSoftwareGl && graphics.postProcessing,
    ssaoEnabled: !isSoftwareGl && !isMobileViewport && graphics.postProcessing && isUltra,
    bloomStrength: isUltra ? 0.36 : isHighOrAbove ? 0.32 : 0.24,
    bloomThreshold: 0.91,
    bloomRadius: 0.52,
    motionBlurEnabled: !isSoftwareGl && graphics.postProcessing && isHighOrAbove,
    particleMultiplier: isMobileViewport ? Math.min(0.75, particleMult) : particleMult,
    rainMultiplier:
      graphics.particles === 'low' ? 0.45 : graphics.particles === 'medium' ? 0.75 : isMobileViewport ? 0.78 : 1.0,
    oceanSegments:
      graphics.environmentDetail === 'low' ? 24 : graphics.environmentDetail === 'medium' ? 56 : 88,
    anisotropyCap: isSoftwareGl ? 1 : graphics.textureQuality === 'high' ? 8 : graphics.textureQuality === 'medium' ? 4 : 1,
  };
}
