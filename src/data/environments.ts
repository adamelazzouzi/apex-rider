export type EnvironmentMood =
  | 'clear_day'
  | 'golden_sunset'
  | 'overcast_wet'
  | 'night_floodlit'
  | 'studio';

export interface EnvironmentPreset {
  id: string;
  mood: EnvironmentMood;
  toneMapping: 'agx' | 'aces';
  exposure: number;
  sky: {
    zenith: string;
    mid: string;
    horizon: string;
    ground: string;
    sunColor: string;
    sunHaloColor: string;
    sunElevationDeg: number;
    /** Offset in degrees relative to camera forward on the start straight (0 = straight ahead). */
    sunAzimuthOffsetDeg: number;
    sunDiscSize: number;
    sunGlowStrength: number;
    cloudCoverage: number;
    cloudDensity: number;
    cloudColor: string;
    cloudShadowColor: string;
    cloudHeight: number;
    starIntensity: number;
  };
  fog: {
    color: string;
    near: number;
    far: number;
    density: number;
    useExp2: boolean;
  };
  lighting: {
    sunColor: string;
    sunIntensity: number;
    hemiSkyColor: string;
    hemiGroundColor: string;
    hemiIntensity: number;
    rimColor: string;
    rimIntensity: number;
    envIntensity: number;
    nightFloodPoolIntensity: number;
    nightFloodPoolColor: string;
  };
  post: {
    bloomStrength: number;
    bloomRadius: number;
    bloomThreshold: number;
    vignetteStrength: number;
    vignetteSoftness: number;
    saturation: number;
    contrast: number;
    tintShadows: [number, number, number];
    tintHighlights: [number, number, number];
  };
  shadow: {
    frustumHalfSize: number;
    bias: number;
    normalBias: number;
    radius: number;
  };
}

const CLEAR_DAY_BASE: EnvironmentPreset = {
  id: 'clear_day',
  mood: 'clear_day',
  toneMapping: 'agx',
  exposure: 1.06,
  sky: {
    zenith: '#1c569e',
    mid: '#5a97d1',
    horizon: '#d8e8f5',
    ground: '#5d6b56',
    sunColor: '#fff6e3',
    sunHaloColor: '#ffe0b8',
    sunElevationDeg: 34,
    sunAzimuthOffsetDeg: 38,
    sunDiscSize: 0.02,
    sunGlowStrength: 0.42,
    cloudCoverage: 0.48,
    cloudDensity: 0.72,
    cloudColor: '#f8fafc',
    cloudShadowColor: '#9fb4cb',
    cloudHeight: 0.2,
    starIntensity: 0,
  },
  fog: {
    color: '#cfe0ee',
    near: 150,
    far: 760,
    density: 0.00135,
    useExp2: true,
  },
  lighting: {
    sunColor: '#fff1d6',
    sunIntensity: 3.1,
    hemiSkyColor: '#91c6f0',
    hemiGroundColor: '#525647',
    hemiIntensity: 0.72,
    rimColor: '#c2def8',
    rimIntensity: 0.45,
    envIntensity: 0.78,
    nightFloodPoolIntensity: 0,
    nightFloodPoolColor: '#dceeff',
  },
  post: {
    bloomStrength: 0.16,
    bloomRadius: 0.35,
    bloomThreshold: 1.08,
    vignetteStrength: 0.22,
    vignetteSoftness: 0.72,
    saturation: 1.06,
    contrast: 1.06,
    tintShadows: [0.97, 0.99, 1.03],
    tintHighlights: [1.03, 1.01, 0.98],
  },
  shadow: {
    frustumHalfSize: 44,
    bias: -0.00035,
    normalBias: 0.022,
    radius: 2.6,
  },
};

export const GOLDEN_SUNSET_PRESET: EnvironmentPreset = {
  id: 'golden_sunset',
  mood: 'golden_sunset',
  toneMapping: 'agx',
  exposure: 1.08,
  sky: {
    zenith: '#1d3668',
    mid: '#6e6a8c',
    horizon: '#f2b472',
    ground: '#3c2e28',
    sunColor: '#fff3d4',
    sunHaloColor: '#ffc47c',
    sunElevationDeg: 11.0,
    sunAzimuthOffsetDeg: 32,
    sunDiscSize: 0.03,
    sunGlowStrength: 0.68,
    cloudCoverage: 0.48,
    cloudDensity: 0.64,
    cloudColor: '#ffd2a0',
    cloudShadowColor: '#564e6b',
    cloudHeight: 0.2,
    starIntensity: 0.03,
  },
  fog: {
    color: '#cf9e7a',
    near: 105,
    far: 640,
    density: 0.0017,
    useExp2: true,
  },
  lighting: {
    sunColor: '#ffbe78',
    sunIntensity: 3.1,
    hemiSkyColor: '#7e90c0',
    hemiGroundColor: '#4c382c',
    hemiIntensity: 0.68,
    rimColor: '#ffb870',
    rimIntensity: 0.85,
    envIntensity: 0.82,
    nightFloodPoolIntensity: 0,
    nightFloodPoolColor: '#ffd4a0',
  },
  post: {
    bloomStrength: 0.3,
    bloomRadius: 0.44,
    bloomThreshold: 0.98,
    vignetteStrength: 0.3,
    vignetteSoftness: 0.68,
    saturation: 1.12,
    contrast: 1.09,
    tintShadows: [0.95, 0.95, 1.05],
    tintHighlights: [1.06, 1.0, 0.93],
  },
  shadow: {
    frustumHalfSize: 48,
    bias: -0.0004,
    normalBias: 0.025,
    radius: 3.0,
  },
};

export const OVERCAST_WET_PRESET: EnvironmentPreset = {
  id: 'overcast_wet',
  mood: 'overcast_wet',
  toneMapping: 'agx',
  exposure: 0.98,
  sky: {
    zenith: '#384652',
    mid: '#647683',
    horizon: '#a4b3bc',
    ground: '#36413b',
    sunColor: '#dce6ee',
    sunHaloColor: '#b7c7d2',
    sunElevationDeg: 28,
    sunAzimuthOffsetDeg: 52,
    sunDiscSize: 0.045,
    sunGlowStrength: 0.24,
    cloudCoverage: 0.78,
    cloudDensity: 0.72,
    cloudColor: '#cfd8df',
    cloudShadowColor: '#667580',
    cloudHeight: 0.22,
    starIntensity: 0,
  },
  fog: {
    color: '#9aaab4',
    near: 70,
    far: 470,
    density: 0.0024,
    useExp2: true,
  },
  lighting: {
    sunColor: '#d8e4ec',
    sunIntensity: 1.35,
    hemiSkyColor: '#8ea3b2',
    hemiGroundColor: '#2d3730',
    hemiIntensity: 0.82,
    rimColor: '#bfd2df',
    rimIntensity: 0.35,
    envIntensity: 0.68,
    nightFloodPoolIntensity: 0,
    nightFloodPoolColor: '#dce8f0',
  },
  post: {
    bloomStrength: 0.14,
    bloomRadius: 0.36,
    bloomThreshold: 1.12,
    vignetteStrength: 0.28,
    vignetteSoftness: 0.72,
    saturation: 0.94,
    contrast: 1.07,
    tintShadows: [0.95, 0.99, 1.04],
    tintHighlights: [0.99, 1.01, 1.03],
  },
  shadow: {
    frustumHalfSize: 44,
    bias: -0.0004,
    normalBias: 0.025,
    radius: 3.4,
  },
};

export const NIGHT_FLOODLIT_PRESET: EnvironmentPreset = {
  id: 'night_floodlit',
  mood: 'night_floodlit',
  toneMapping: 'agx',
  exposure: 1.24,
  sky: {
    zenith: '#0e1b33',
    mid: '#1b3152',
    horizon: '#314d75',
    ground: '#121822',
    sunColor: '#c6defc',
    sunHaloColor: '#5078ad',
    sunElevationDeg: 24,
    sunAzimuthOffsetDeg: -48,
    sunDiscSize: 0.015,
    sunGlowStrength: 0.25,
    cloudCoverage: 0.36,
    cloudDensity: 0.38,
    cloudColor: '#364d6e',
    cloudShadowColor: '#162236',
    cloudHeight: 0.28,
    starIntensity: 0.72,
  },
  fog: {
    color: '#1f2f45',
    near: 72,
    far: 450,
    density: 0.0023,
    useExp2: true,
  },
  lighting: {
    sunColor: '#a8caef',
    sunIntensity: 1.08,
    hemiSkyColor: '#567cb0',
    hemiGroundColor: '#222b36',
    hemiIntensity: 0.85,
    rimColor: '#98c4ff',
    rimIntensity: 0.75,
    envIntensity: 0.56,
    nightFloodPoolIntensity: 205,
    nightFloodPoolColor: '#eef5ff',
  },
  post: {
    bloomStrength: 0.48,
    bloomRadius: 0.5,
    bloomThreshold: 0.92,
    vignetteStrength: 0.34,
    vignetteSoftness: 0.66,
    saturation: 1.08,
    contrast: 1.12,
    tintShadows: [0.93, 0.97, 1.08],
    tintHighlights: [1.04, 1.02, 1.0],
  },
  shadow: {
    frustumHalfSize: 42,
    bias: -0.0004,
    normalBias: 0.025,
    radius: 3.0,
  },
};

export const STUDIO_PRESET: EnvironmentPreset = {
  id: 'studio',
  mood: 'studio',
  toneMapping: 'agx',
  exposure: 1.06,
  sky: {
    zenith: '#10151c',
    mid: '#141a22',
    horizon: '#182028',
    ground: '#101418',
    sunColor: '#fff2e2',
    sunHaloColor: '#d0e2f5',
    sunElevationDeg: 45,
    sunAzimuthOffsetDeg: 35,
    sunDiscSize: 0.02,
    sunGlowStrength: 0.1,
    cloudCoverage: 0,
    cloudDensity: 0,
    cloudColor: '#182028',
    cloudShadowColor: '#10151c',
    cloudHeight: 0.5,
    starIntensity: 0,
  },
  fog: {
    color: '#12181f',
    near: 14,
    far: 34,
    density: 0.032,
    useExp2: false,
  },
  lighting: {
    sunColor: '#fff2e0',
    sunIntensity: 2.35,
    hemiSkyColor: '#98bbd9',
    hemiGroundColor: '#1e252c',
    hemiIntensity: 0.72,
    rimColor: '#ff9666',
    rimIntensity: 0.7,
    envIntensity: 0.85,
    nightFloodPoolIntensity: 0,
    nightFloodPoolColor: '#eef5ff',
  },
  post: {
    bloomStrength: 0.18,
    bloomRadius: 0.36,
    bloomThreshold: 1.05,
    vignetteStrength: 0.25,
    vignetteSoftness: 0.7,
    saturation: 1.05,
    contrast: 1.07,
    tintShadows: [0.97, 0.99, 1.03],
    tintHighlights: [1.03, 1.01, 0.98],
  },
  shadow: {
    frustumHalfSize: 8,
    bias: -0.0003,
    normalBias: 0.015,
    radius: 2.4,
  },
};

const EVENT_PRESET_OVERRIDES: Partial<Record<number, EnvironmentPreset>> = {
  // Event 1: Crisp bright morning practice
  1: {
    ...CLEAR_DAY_BASE,
    id: 'ev1_morning_clear',
    sky: { ...CLEAR_DAY_BASE.sky, sunElevationDeg: 29, sunAzimuthOffsetDeg: 42 },
  },
  // Event 2: Sunny warm valley
  2: {
    ...CLEAR_DAY_BASE,
    id: 'ev2_valley_day',
    exposure: 1.02,
    sky: {
      ...CLEAR_DAY_BASE.sky,
      zenith: '#164d8f',
      mid: '#5293cc',
      horizon: '#dae6d5',
      sunElevationDeg: 38,
      sunAzimuthOffsetDeg: -36,
      cloudCoverage: 0.38,
    },
    fog: { ...CLEAR_DAY_BASE.fog, color: '#cedbd0', density: 0.00135 },
  },
  // Event 3: Crisp alpine high mountain
  3: {
    ...CLEAR_DAY_BASE,
    id: 'ev3_alpine_day',
    exposure: 0.98,
    sky: {
      ...CLEAR_DAY_BASE.sky,
      zenith: '#103c78',
      mid: '#447fb8',
      horizon: '#d0deec',
      sunElevationDeg: 42,
      sunAzimuthOffsetDeg: 58,
      cloudCoverage: 0.48,
      cloudDensity: 0.62,
    },
    fog: { ...CLEAR_DAY_BASE.fog, color: '#c0cfde', density: 0.0015 },
    lighting: { ...CLEAR_DAY_BASE.lighting, sunColor: '#f8fbff', sunIntensity: 3.1 },
  },
  // Event 4: Urban riverfront afternoon
  4: {
    ...CLEAR_DAY_BASE,
    id: 'ev4_urban_day',
    exposure: 1.0,
    sky: {
      ...CLEAR_DAY_BASE.sky,
      zenith: '#274d75',
      mid: '#6489ad',
      horizon: '#cdd6de',
      sunElevationDeg: 26,
      sunAzimuthOffsetDeg: -48,
      cloudCoverage: 0.56,
    },
    fog: { ...CLEAR_DAY_BASE.fog, color: '#bec8d2', density: 0.00175 },
  },
  // Event 5: High-speed clear northern speedway
  5: {
    ...CLEAR_DAY_BASE,
    id: 'ev5_speedway_day',
    sky: { ...CLEAR_DAY_BASE.sky, sunElevationDeg: 36, sunAzimuthOffsetDeg: 32, cloudCoverage: 0.4 },
  },
  // Event 6: Overcast wet forest
  6: OVERCAST_WET_PRESET,
  // Event 7: Golden sunset (star mood #1)
  7: {
    ...GOLDEN_SUNSET_PRESET,
    id: 'ev7_coast_sunset',
    sky: { ...GOLDEN_SUNSET_PRESET.sky, sunElevationDeg: 11.5, sunAzimuthOffsetDeg: 32 },
  },
  // Event 8: Night floodlights (star mood #2)
  8: NIGHT_FLOODLIT_PRESET,
  // Event 9: Late crisp golden-amber afternoon (technical qualifying)
  9: {
    ...CLEAR_DAY_BASE,
    id: 'ev9_late_afternoon',
    exposure: 1.04,
    sky: {
      ...CLEAR_DAY_BASE.sky,
      zenith: '#244073',
      mid: '#7682a6',
      horizon: '#ecc298',
      sunColor: '#ffe4c4',
      sunHaloColor: '#ffba7e',
      sunElevationDeg: 16,
      sunAzimuthOffsetDeg: -34,
      sunDiscSize: 0.026,
      sunGlowStrength: 0.58,
      cloudCoverage: 0.46,
      cloudColor: '#f8d8ba',
      cloudShadowColor: '#666378',
      cloudHeight: 0.2,
    },
    fog: { ...CLEAR_DAY_BASE.fog, color: '#cfb09a', density: 0.00155 },
    lighting: {
      ...CLEAR_DAY_BASE.lighting,
      sunColor: '#ffd4a6',
      sunIntensity: 3.0,
      hemiSkyColor: '#8ea4cc',
      hemiGroundColor: '#524338',
      rimColor: '#ffc694',
      rimIntensity: 0.65,
    },
  },
  // Event 10: Grand Final golden sunset (star mood #1)
  10: {
    ...GOLDEN_SUNSET_PRESET,
    id: 'ev10_grand_final_sunset',
    exposure: 1.08,
    sky: {
      ...GOLDEN_SUNSET_PRESET.sky,
      zenith: '#1a2f5e',
      mid: '#6e6082',
      horizon: '#f5b06e',
      sunElevationDeg: 11.0,
      sunAzimuthOffsetDeg: -32,
      sunGlowStrength: 0.72,
      cloudCoverage: 0.52,
    },
    post: {
      ...GOLDEN_SUNSET_PRESET.post,
      bloomStrength: 0.34,
    },
  },
};

export function getEnvironmentPreset(eventId: number): EnvironmentPreset {
  return EVENT_PRESET_OVERRIDES[eventId] ?? CLEAR_DAY_BASE;
}

/**
 * Computes a normalized world-space unit vector pointing FROM the origin TOWARD the sun.
 * Aligns relative to the circuit start heading so golden sunsets frame the opening grid vista.
 */
export function computeSunDirection(
  preset: EnvironmentPreset,
  trackStartForwardX: number,
  trackStartForwardZ: number,
): [number, number, number] {
  const baseYaw = Math.atan2(trackStartForwardX, trackStartForwardZ);
  const azRad = baseYaw + (preset.sky.sunAzimuthOffsetDeg * Math.PI) / 180;
  const elRad = (preset.sky.sunElevationDeg * Math.PI) / 180;
  const cosEl = Math.cos(elRad);
  return [
    Math.sin(azRad) * cosEl,
    Math.sin(elRad),
    Math.cos(azRad) * cosEl,
  ];
}
