import { GAME_CONFIG } from '../game/core/config';
import type { TrackDefinition } from '../game/core/types';

/**
 * Circuito 1: «Vuelta de acceso»
 * Closed clockwise circuit (facing -Z at start/finish).
 * Wide 14 m asphalt, smooth flowing corners, generous runoff, ~1,750 m per lap.
 */
export const CIRCUIT_1: TrackDefinition = {
  id: 'circuit-1-access',
  name: 'Vuelta de acceso',
  laps: GAME_CONFIG.laps,
  width: GAME_CONFIG.track.halfWidth * 2,
  runoffWidth: GAME_CONFIG.track.runoffWidth,
  controlPoints: [
    { x: 0, z: 40 },
    { x: 0, z: -120 },
    { x: 0, z: -260 },
    { x: 85, z: -375 },
    { x: 230, z: -355 },
    { x: 350, z: -245 },
    { x: 345, z: -90 },
    { x: 295, z: 50 },
    { x: 320, z: 185 },
    { x: 225, z: 290 },
    { x: 88, z: 278 },
    { x: 10, z: 175 },
  ],
};
