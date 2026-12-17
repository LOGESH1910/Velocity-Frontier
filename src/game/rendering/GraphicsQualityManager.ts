import {
  GraphicsQualityProfile,
  GraphicsSettings,
  WeatherPresetId,
  WorldId,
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
  precipitationKind?: 'rain' | 'snow' | 'sand';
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

export function getWeatherMeta(id: WeatherPresetId, worldId: WorldId = 'azure_coast'): WeatherMeta {
  const base = WEATHER_CATALOG.find((w) => w.id === id) ?? WEATHER_CATALOG[0];
  if (worldId === 'dustline_desert') {
    const map: Partial<Record<WeatherPresetId, Partial<WeatherMeta>>> = {
      clear_sunset: { label: 'Crimson Canyon Dusk', shortLabel: 'Canyon Dusk', description: 'Crisp red-rock twilight over sunlit dunes and high-grip canyon tarmac.' },
      golden_hour: { label: 'Mirage Heatwave', shortLabel: 'Mirage', description: 'Blazing amber sunbeams with atmospheric desert heat shimmer.' },
      cloudy: { label: 'Dust Haze', shortLabel: 'Haze', description: 'High desert overcast with wind-suspended ochre silt and cool shadow contrast.' },
      light_rain: { label: 'Sand Squall', shortLabel: 'Sand Wind', description: 'Crosswind desert gusts driving sand across canyon curves and slick damp shoulders.' },
      heavy_rain: { label: 'Desert Sandstorm', shortLabel: 'Sandstorm', description: 'Dense wind-whipped dust storm reducing sightlines with amber beacons active.' },
      night: { label: 'Starlit Canyon', shortLabel: 'Night', description: 'Clear desert starfield, projector beams, and canyon floodlight pylons.' },
    };
    return { ...base, ...(map[id] ?? {}) };
  }
  if (worldId === 'apex_alpine') {
    const map: Partial<Record<WeatherPresetId, Partial<WeatherMeta>>> = {
      clear_sunset: { label: 'Alpine Sunset', shortLabel: 'Sunset', description: 'Crisp mountain air, rose-gold glacier peaks, and brisk evening shadows.' },
      golden_hour: { label: 'Summit Dawn', shortLabel: 'Dawn', description: 'Sharp low-angle golden sunlight across snow ridges and glacial lakes.' },
      cloudy: { label: 'Mountain Fog', shortLabel: 'Fog', description: 'High-altitude cloud bank enveloping pine slopes and stone viaducts.' },
      light_rain: { label: 'Light Snowfall', shortLabel: 'Snowfall', description: 'Flurries drifting across damp passes with reduced snow-zone grip.' },
      heavy_rain: { label: 'Alpine Blizzard', shortLabel: 'Blizzard', description: 'Driving mountain snowstorm with icy hairpins and luminous track markers.' },
      night: { label: 'Glacier Midnight', shortLabel: 'Night', description: 'Moonlit peaks, crisp frost shimmer, and illuminated mountain tunnels.' },
    };
    return { ...base, ...(map[id] ?? {}) };
  }
  if (worldId === 'neon_metropolis') {
    const map: Partial<Record<WeatherPresetId, Partial<WeatherMeta>>> = {
      clear_sunset: { label: 'Skyline Dusk', shortLabel: 'Dusk', description: 'Warm amber horizon behind towering glass canyons as city LEDs ignite.' },
      golden_hour: { label: 'Harbor Sunset', shortLabel: 'Sunset', description: 'Low golden light reflecting off glass facades and elevated expressways.' },
      cloudy: { label: 'Smog Overcast', shortLabel: 'Overcast', description: 'Moody urban cloud ceiling amplifying cyan and amber architectural glow.' },
      light_rain: { label: 'Neon Drizzle', shortLabel: 'Neon Rain', description: 'Slick mirror-like asphalt reflecting vibrant city light towers.' },
      heavy_rain: { label: 'Cyber Downpour', shortLabel: 'Storm', description: 'Heavy urban rainstorm with intense wet-surface specular reflections.' },
      night: { label: 'Neon Midnight', shortLabel: 'Midnight', description: 'Full luminous metropolis skyline, expressway beacons, and glowing tunnels.' },
    };
    return { ...base, ...(map[id] ?? {}) };
  }
  if (worldId === 'wildshadow_forest') {
    const map: Partial<Record<WeatherPresetId, Partial<WeatherMeta>>> = {
      clear_sunset: { label: 'Canopy Sunset', shortLabel: 'Sunset', description: 'Warm dusk rays filtering through towering evergreen valley timber.' },
      golden_hour: { label: 'Sunbeam Valley', shortLabel: 'Sunbeams', description: 'Golden volumetric shafts piercing morning mist and waterfall spray.' },
      cloudy: { label: 'Emerald Mist', shortLabel: 'Mist', description: 'Cool valley fog hugging pine ridges and mossy riverbanks.' },
      light_rain: { label: 'Forest Shower', shortLabel: 'Shower', description: 'Slick woodland asphalt, wet timber bridges, and damp gravel edges.' },
      heavy_rain: { label: 'Tempest Woods', shortLabel: 'Storm', description: 'Heavy canopy downpour turning forest shoulders muddy and treacherous.' },
      night: { label: 'Shadowed Woods', shortLabel: 'Night', description: 'Pitch-dark forest canopy pierced by hypercar beams and corner beacons.' },
    };
    return { ...base, ...(map[id] ?? {}) };
  }
  return base;
}

export function getWeatherAtmosphereParams(
  id: WeatherPresetId,
  worldId: WorldId = 'azure_coast',
): WeatherAtmosphereParams {
  const base = getBaseWeatherAtmosphereParams(id);
  if (worldId === 'azure_coast') return base;

  if (worldId === 'dustline_desert') {
    switch (id) {
      case 'light_rain':
      case 'heavy_rain': {
        const heavy = id === 'heavy_rain';
        return {
          ...base,
          skyTop: heavy ? '#4E3122' : '#402B24',
          skyMid: heavy ? '#8A5638' : '#7A5138',
          skyHorizon: heavy ? '#D48C56' : '#E2A369',
          sunGlow: '#FFA24C',
          fogColor: heavy ? '#9E6B47' : '#855F45',
          fogDensityRace: heavy ? 0.0046 : 0.003,
          hemiSky: '#F0BA86',
          hemiGround: '#4A2E1D',
          keyColor: '#FFD09C',
          keyIntensity: heavy ? 1.75 : 2.1,
          rimColor: '#FF9447',
          asphaltWetness: 0.04,
          puddleCoverage: 0.0,
          rainIntensity: heavy ? 0.92 : 0.45,
          windStrength: heavy ? 0.95 : 0.72,
          waterSprayColor: '#E5B87B',
          precipitationKind: 'sand',
        };
      }
      case 'night':
        return {
          ...base,
          skyTop: '#070812',
          skyMid: '#18182E',
          skyHorizon: '#3B2C44',
          sunGlow: '#FF9B42',
          fogColor: '#191728',
          hemiGround: '#2A1D18',
          rimColor: '#F59E0B',
          asphaltWetness: 0.02,
          puddleCoverage: 0.0,
          waterSprayColor: '#C9A276',
          precipitationKind: 'sand',
        };
      case 'cloudy':
        return {
          ...base,
          skyTop: '#3B3438',
          skyMid: '#6E5A50',
          skyHorizon: '#C99E7B',
          fogColor: '#7A6454',
          hemiSky: '#DFC5AE',
          hemiGround: '#3E2B1E',
          keyColor: '#F4D8BE',
          asphaltWetness: 0.02,
          puddleCoverage: 0.0,
          waterSprayColor: '#D6B183',
          precipitationKind: 'sand',
        };
      case 'golden_hour':
      case 'clear_sunset':
      default:
        return {
          ...base,
          skyTop: '#1E1B33',
          skyMid: '#6E352C',
          skyHorizon: '#FF9D47',
          sunGlow: '#FF6B2B',
          fogColor: '#694435',
          fogDensityRace: 0.0021,
          hemiSky: '#FFD4A6',
          hemiGround: '#47281A',
          keyColor: '#FFE0B5',
          keyIntensity: 2.85,
          rimColor: '#FF8F42',
          asphaltWetness: 0.0,
          puddleCoverage: 0.0,
          waterSprayColor: '#E5B87B',
          precipitationKind: 'sand',
        };
    }
  }

  if (worldId === 'apex_alpine') {
    switch (id) {
      case 'light_rain':
      case 'heavy_rain': {
        const heavy = id === 'heavy_rain';
        return {
          ...base,
          skyTop: heavy ? '#1D293B' : '#263850',
          skyMid: heavy ? '#4B607A' : '#587494',
          skyHorizon: heavy ? '#9EB4CC' : '#BDD2E6',
          sunGlow: '#E6F2FF',
          fogColor: heavy ? '#7E95AD' : '#738BA6',
          fogDensityRace: heavy ? 0.0048 : 0.0031,
          hemiSky: '#DCEBFF',
          hemiGround: '#3A4A5E',
          keyColor: '#EFF7FF',
          keyIntensity: heavy ? 1.55 : 1.85,
          rimColor: '#7EE8FF',
          asphaltWetness: heavy ? 0.68 : 0.45,
          puddleCoverage: heavy ? 0.42 : 0.22,
          rainIntensity: heavy ? 0.96 : 0.54,
          waterSprayColor: '#EDF6FF',
          precipitationKind: 'snow',
        };
      }
      case 'night':
        return {
          ...base,
          skyTop: '#050B18',
          skyMid: '#0F223E',
          skyHorizon: '#2A4E78',
          sunGlow: '#38E8FF',
          fogColor: '#122238',
          hemiSky: '#6FA3E8',
          hemiGround: '#1D2C3F',
          rimColor: '#38E8FF',
          asphaltWetness: 0.25,
          waterSprayColor: '#DDEFFF',
          precipitationKind: 'snow',
        };
      case 'cloudy':
        return {
          ...base,
          skyTop: '#2A3B4F',
          skyMid: '#566D85',
          skyHorizon: '#B2C6D9',
          fogColor: '#697F96',
          fogDensityRace: 0.0032,
          hemiSky: '#D5E5F5',
          hemiGround: '#2C3847',
          waterSprayColor: '#DCEBFA',
          precipitationKind: 'snow',
        };
      case 'golden_hour':
      case 'clear_sunset':
      default:
        return {
          ...base,
          skyTop: '#0D2345',
          skyMid: '#2E5B8A',
          skyHorizon: id === 'golden_hour' ? '#FFC48C' : '#F4B69C',
          sunGlow: '#FFB87A',
          fogColor: '#486787',
          fogDensityRace: 0.0016,
          hemiSky: '#CBE5FF',
          hemiGround: '#2B3A4A',
          keyColor: '#FFF0DC',
          keyIntensity: 2.7,
          rimColor: '#6AD4FF',
          waterSprayColor: '#E8F3FF',
          precipitationKind: 'snow',
        };
    }
  }

  if (worldId === 'neon_metropolis') {
    switch (id) {
      case 'light_rain':
      case 'heavy_rain': {
        const heavy = id === 'heavy_rain';
        return {
          ...base,
          skyTop: '#070A16',
          skyMid: '#121E38',
          skyHorizon: '#233B66',
          sunGlow: '#00E5FF',
          fogColor: '#131E36',
          fogDensityRace: heavy ? 0.0034 : 0.0024,
          hemiSky: '#6898D8',
          hemiGround: '#101829',
          keyColor: '#C2DEFF',
          keyIntensity: heavy ? 1.55 : 1.75,
          rimColor: '#00E5FF',
          rimIntensity: 2.0,
          asphaltWetness: heavy ? 1.0 : 0.85,
          puddleCoverage: heavy ? 0.9 : 0.65,
          headlightBeamStrength: 0.9,
          bloomMultiplier: 1.38,
          gantryGlowMultiplier: 1.9,
          exposure: 1.12,
          precipitationKind: 'rain',
        };
      }
      case 'night':
        return {
          ...base,
          skyTop: '#040610',
          skyMid: '#0A1328',
          skyHorizon: '#182C54',
          sunGlow: '#00E5FF',
          fogColor: '#0C152B',
          fogDensityRace: 0.0021,
          hemiSky: '#5C88D6',
          hemiGround: '#0F1624',
          keyColor: '#C7DCFF',
          keyIntensity: 2.15,
          rimColor: '#00E5FF',
          rimIntensity: 2.05,
          asphaltWetness: 0.58,
          puddleCoverage: 0.35,
          headlightBeamStrength: 1.0,
          bloomMultiplier: 1.42,
          gantryGlowMultiplier: 2.15,
          exposure: 1.18,
          precipitationKind: 'rain',
        };
      default:
        return {
          ...base,
          skyTop: '#101830',
          skyMid: '#293B63',
          skyHorizon: id === 'golden_hour' ? '#FF9E5E' : '#EB8D65',
          fogColor: '#253352',
          asphaltWetness: 0.22,
          puddleCoverage: 0.14,
          bloomMultiplier: 1.18,
          gantryGlowMultiplier: 1.45,
          precipitationKind: 'rain',
        };
    }
  }

  // wildshadow_forest
  switch (id) {
    case 'light_rain':
    case 'heavy_rain': {
      const heavy = id === 'heavy_rain';
      return {
        ...base,
        skyTop: '#11221E',
        skyMid: '#24403A',
        skyHorizon: '#56786F',
        sunGlow: '#8CD4B8',
        fogColor: '#36524B',
        fogDensityRace: heavy ? 0.0042 : 0.003,
        hemiSky: '#98C4B4',
        hemiGround: '#16261E',
        keyColor: '#C9E8DA',
        keyIntensity: heavy ? 1.4 : 1.65,
        rimColor: '#4ADE80',
        waterSprayColor: '#B5C2B4',
        precipitationKind: 'rain',
      };
    }
    case 'night':
      return {
        ...base,
        skyTop: '#040C0B',
        skyMid: '#0A1E1B',
        skyHorizon: '#163B35',
        sunGlow: '#34D399',
        fogColor: '#0C1E1B',
        hemiSky: '#3E7A69',
        hemiGround: '#0B1712',
        rimColor: '#10B981',
        precipitationKind: 'rain',
      };
    case 'cloudy':
      return {
        ...base,
        skyTop: '#1D2F2B',
        skyMid: '#3C5951',
        skyHorizon: '#89A89C',
        fogColor: '#4D6B62',
        fogDensityRace: 0.0033,
        hemiSky: '#B2D4C6',
        hemiGround: '#192920',
        precipitationKind: 'rain',
      };
    case 'golden_hour':
    case 'clear_sunset':
    default:
      return {
        ...base,
        skyTop: '#0B2420',
        skyMid: '#204A3F',
        skyHorizon: '#EAA85A',
        sunGlow: '#FFB75E',
        fogColor: '#314F44',
        fogDensityRace: 0.0022,
        hemiSky: '#BBE6C9',
        hemiGround: '#1C2E21',
        keyColor: '#FFE8BA',
        keyIntensity: 2.55,
        rimColor: '#34D399',
        volumetricSunStrength: id === 'golden_hour' ? 1.0 : 0.72,
        precipitationKind: 'rain',
      };
  }
}

function getBaseWeatherAtmosphereParams(id: WeatherPresetId): WeatherAtmosphereParams {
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
