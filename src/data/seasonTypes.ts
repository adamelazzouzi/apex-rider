import type { Medal, TrackDefinition } from '../game/core/types';

export type TrackSceneryStyle =
  | 'meadow'
  | 'valley'
  | 'mountain'
  | 'urban'
  | 'speedway'
  | 'forest'
  | 'coast'
  | 'night'
  | 'technical'
  | 'championship';

export interface TrackTheme {
  style: TrackSceneryStyle;
  groundColor: string;
  gravelColor: string;
  railAccent: string;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  fogColor: string;
  ambientSky: string;
  ambientGround: string;
  sunColor: string;
  sunIntensity: number;
  treePalette: number[];
  isDuskOrNight: boolean;
  gripMultiplier?: number;
  wetAsphalt?: boolean;
}

export interface SeasonEventDef {
  eventId: number; // 1..10
  name: string;
  laps: number;
  environment: string;
  character: string;
  objective: string;
  accentColor: string;
  aiBaseSkill: number; // 0.80 -> 0.97
  track: TrackDefinition;
  theme: TrackTheme;
}

export type EventStatus = 'completed' | 'available' | 'locked';

export interface EventRecord {
  eventId: number;
  completed: boolean;
  bestRank: number | null;
  bestMedal: Medal;
  bestTime: number | null;
  bestLapTime: number | null;
}

export interface CampaignState {
  started: boolean;
  unlockedUpTo: number; // 1..10
  isChampion: boolean;
  lastUnlockedEventId: number | null;
  lastResultEventId: number | null;
  records: Record<string, EventRecord>;
}

export interface RaceOutcomeSummary {
  previousRecord: EventRecord | null;
  newRecord: EventRecord | null;
  improvedRank: boolean;
  improvedTime: boolean;
  improvedBestLap: boolean;
  unlockedEventId: number | null;
  becameChampion: boolean;
  isFinalEvent: boolean;
}
