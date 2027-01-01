import { GAME_CONFIG } from '../game/core/config';
import type { TrackDefinition } from '../game/core/types';
import { CIRCUIT_1 } from './circuit1';

const W = GAME_CONFIG.track.halfWidth * 2;
const RO = GAME_CONFIG.track.runoffWidth;

// 2. Curvas del valle — 3 laps, flowing linked S-curves (~1,760 m)
export const CIRCUIT_2: TrackDefinition = {
  id: 'circuit-2-valley',
  name: 'Curvas del valle',
  laps: 3,
  width: W,
  runoffWidth: RO,
  controlPoints: [
    { x: 0, z: 50 },
    { x: 0, z: -110 },
    { x: 0, z: -245 },
    { x: 95, z: -340 },
    { x: 225, z: -290 },
    { x: 280, z: -155 },
    { x: 385, z: -110 },
    { x: 425, z: 25 },
    { x: 330, z: 145 },
    { x: 245, z: 250 },
    { x: 100, z: 265 },
    { x: 8, z: 175 },
  ],
};

// 3. Puerto de altura — 3 laps, mountain hairpins & switchbacks (~1,790 m)
export const CIRCUIT_3: TrackDefinition = {
  id: 'circuit-3-mountain',
  name: 'Puerto de altura',
  laps: 3,
  width: W,
  runoffWidth: RO,
  controlPoints: [
    { x: 0, z: 60 },
    { x: 0, z: -100 },
    { x: 0, z: -245 },
    { x: 95, z: -350 },
    { x: 225, z: -295 },
    { x: 255, z: -175 },
    { x: 350, z: -125 },
    { x: 430, z: -100 },
    { x: 450, z: 20 },
    { x: 375, z: 145 },
    { x: 240, z: 245 },
    { x: 90, z: 235 },
    { x: 5, z: 155 },
  ],
};

// 4. Ribera urbana — 3 laps, tighter rhythmic city corners (~1,640 m)
export const CIRCUIT_4: TrackDefinition = {
  id: 'circuit-4-urban',
  name: 'Ribera urbana',
  laps: 3,
  width: 13.0,
  runoffWidth: 5.5,
  controlPoints: [
    { x: 0, z: 45 },
    { x: 0, z: -100 },
    { x: 0, z: -230 },
    { x: 115, z: -315 },
    { x: 255, z: -305 },
    { x: 330, z: -200 },
    { x: 280, z: -65 },
    { x: 365, z: 65 },
    { x: 315, z: 215 },
    { x: 175, z: 260 },
    { x: 45, z: 205 },
  ],
};

// 5. Autódromo Norte — 4 laps, long fast straights & sweeping turns (~1,900 m)
export const CIRCUIT_5: TrackDefinition = {
  id: 'circuit-5-north',
  name: 'Autódromo Norte',
  laps: 4,
  width: W,
  runoffWidth: RO,
  controlPoints: [
    { x: 0, z: 70 },
    { x: 0, z: -130 },
    { x: 0, z: -330 },
    { x: 115, z: -430 },
    { x: 290, z: -410 },
    { x: 390, z: -275 },
    { x: 375, z: -80 },
    { x: 365, z: 135 },
    { x: 270, z: 260 },
    { x: 105, z: 265 },
    { x: 5, z: 185 },
  ],
};

export { CIRCUIT_1 };
