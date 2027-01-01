import { GAME_CONFIG } from '../game/core/config';
import type { TrackDefinition } from '../game/core/types';

const W = GAME_CONFIG.track.halfWidth * 2;
const RO = GAME_CONFIG.track.runoffWidth;

// 6. Bosque húmedo — 3 laps, technical flowing forest circuit (~1,820 m)
export const CIRCUIT_6: TrackDefinition = {
  id: 'circuit-6-forest',
  name: 'Bosque húmedo',
  laps: 3,
  width: W,
  runoffWidth: RO,
  controlPoints: [
    { x: 0, z: 55 },
    { x: 0, z: -105 },
    { x: 0, z: -240 },
    { x: 95, z: -345 },
    { x: 250, z: -345 },
    { x: 365, z: -245 },
    { x: 325, z: -105 },
    { x: 390, z: 45 },
    { x: 310, z: 190 },
    { x: 185, z: 270 },
    { x: 70, z: 225 },
    { x: 10, z: 155 },
  ],
};

// 7. Costa del viento — 4 laps, fast open coastal sweepers (~1,860 m)
export const CIRCUIT_7: TrackDefinition = {
  id: 'circuit-7-coast',
  name: 'Costa del viento',
  laps: 4,
  width: 15.0,
  runoffWidth: RO,
  controlPoints: [
    { x: 0, z: 65 },
    { x: 0, z: -120 },
    { x: 0, z: -290 },
    { x: 120, z: -405 },
    { x: 295, z: -365 },
    { x: 400, z: -215 },
    { x: 395, z: -35 },
    { x: 315, z: 125 },
    { x: 225, z: 255 },
    { x: 90, z: 260 },
    { x: 6, z: 175 },
  ],
};

// 8. Nocturna APEX — 4 laps, mixed stadium autodrome under cool night sky (~1,790 m)
export const CIRCUIT_8: TrackDefinition = {
  id: 'circuit-8-night',
  name: 'Nocturna APEX',
  laps: 4,
  width: W,
  runoffWidth: RO,
  controlPoints: [
    { x: 0, z: 55 },
    { x: 0, z: -115 },
    { x: 0, z: -275 },
    { x: 105, z: -375 },
    { x: 255, z: -340 },
    { x: 355, z: -215 },
    { x: 300, z: -75 },
    { x: 390, z: 75 },
    { x: 290, z: 235 },
    { x: 140, z: 270 },
    { x: 12, z: 185 },
  ],
};

// 9. Prueba de clasificación — 4 laps, very technical rhythm (~1,820 m)
export const CIRCUIT_9: TrackDefinition = {
  id: 'circuit-9-qualifying',
  name: 'Prueba de clasificación',
  laps: 4,
  width: 13.5,
  runoffWidth: 7.5,
  controlPoints: [
    { x: 0, z: 60 },
    { x: 0, z: -100 },
    { x: 0, z: -230 },
    { x: 105, z: -325 },
    { x: 225, z: -295 },
    { x: 325, z: -345 },
    { x: 430, z: -265 },
    { x: 390, z: -110 },
    { x: 315, z: 10 },
    { x: 365, z: 145 },
    { x: 245, z: 255 },
    { x: 90, z: 245 },
    { x: 6, z: 155 },
  ],
};

// 10. Campeonato Oficial — Gran Final — 5 laps, grand stadium autodrome (~1,940 m)
export const CIRCUIT_10: TrackDefinition = {
  id: 'circuit-10-final',
  name: 'Campeonato Oficial — Gran Final',
  laps: 5,
  width: 15.0,
  runoffWidth: 8.5,
  controlPoints: [
    { x: 0, z: 75 },
    { x: 0, z: -125 },
    { x: 0, z: -315 },
    { x: 115, z: -425 },
    { x: 285, z: -405 },
    { x: 395, z: -275 },
    { x: 345, z: -105 },
    { x: 425, z: 45 },
    { x: 340, z: 215 },
    { x: 195, z: 285 },
    { x: 65, z: 255 },
    { x: 5, z: 175 },
  ],
};
