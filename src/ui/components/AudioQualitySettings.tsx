import { Volume2, VolumeX } from 'lucide-react';
import type { CameraEffectsMode, GameSettings, QualityMode } from '../../game/core/types';
import { STRINGS } from '../strings';

interface AudioQualitySettingsProps {
  settings: GameSettings;
  onUpdate: (patch: Partial<GameSettings>) => void;
}

const QUALITY_ORDER: QualityMode[] = ['auto', 'high', 'low'];
const CAMERA_FX_ORDER: CameraEffectsMode[] = ['full', 'reduced'];

export function AudioQualitySettings({ settings, onUpdate }: AudioQualitySettingsProps) {
  const sliders: Array<{
    id: string;
    label: string;
    value: number;
    key: 'masterVolume' | 'musicVolume' | 'sfxVolume';
  }> = [
    { id: 'vol-master', label: STRINGS.settings.masterVolumeLabel, value: settings.masterVolume, key: 'masterVolume' },
    { id: 'vol-music', label: STRINGS.settings.musicVolumeLabel, value: settings.musicVolume, key: 'musicVolume' },
    { id: 'vol-sfx', label: STRINGS.settings.sfxVolumeLabel, value: settings.sfxVolume, key: 'sfxVolume' },
  ];

  return (
    <>
      <section className="flex flex-col gap-2.5 border-t pt-3" style={{ borderColor: 'var(--border-hairline)' }}>
        <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
          {STRINGS.settings.audioTitle}
        </span>
        {sliders.map((s) => {
          const pct = Math.round(s.value * 100);
          const muted = pct === 0;
          return (
            <div key={s.id} className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor={s.id} className="flex items-center gap-1.5 font-medium" style={{ color: 'var(--text-primary)' }}>
                  {muted ? (
                    <VolumeX size={14} style={{ color: 'var(--state-warning)' }} aria-hidden="true" />
                  ) : (
                    <Volume2 size={14} style={{ color: 'var(--accent-tech)' }} aria-hidden="true" />
                  )}
                  <span>{s.label}</span>
                </label>
                <span
                  className="tabular-nums font-semibold"
                  style={{ color: muted ? 'var(--state-warning)' : 'var(--accent-tech)' }}
                >
                  {muted ? STRINGS.settings.mutedLabel : `${pct} %`}
                </span>
              </div>
              <input
                id={s.id}
                data-testid={`settings-${s.id}`}
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={s.value}
                onChange={(e) => onUpdate({ [s.key]: Number(e.target.value) })}
                className="w-full accent-[#FF5A36] cursor-pointer"
              />
            </div>
          );
        })}
      </section>

      <section className="flex flex-col gap-2 border-t pt-3" style={{ borderColor: 'var(--border-hairline)' }}>
        <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
          {STRINGS.settings.qualityLabel}
        </span>
        <div className="grid grid-cols-3 gap-2">
          {QUALITY_ORDER.map((mode) => {
            const selected = settings.qualityMode === mode;
            return (
              <button
                key={mode}
                type="button"
                data-testid={`settings-quality-${mode}`}
                aria-pressed={selected}
                className="py-1.5 px-2 border text-xs font-semibold uppercase tracking-wider cursor-pointer"
                style={{
                  borderRadius: '4px',
                  backgroundColor: selected ? 'rgba(119, 199, 232, 0.16)' : 'rgba(16, 20, 24, 0.6)',
                  borderColor: selected ? 'var(--accent-tech)' : 'var(--border-hairline)',
                  color: selected ? 'var(--accent-tech)' : 'var(--text-primary)',
                }}
                onClick={() => onUpdate({ qualityMode: mode })}
              >
                {STRINGS.settings.qualityModes[mode]}
              </button>
            );
          })}
        </div>
        <p className="m-0 text-xs" style={{ color: 'var(--text-secondary)' }}>
          {STRINGS.settings.qualityHint}
        </p>
      </section>

      <section className="flex flex-col gap-2 border-t pt-3" style={{ borderColor: 'var(--border-hairline)' }}>
        <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
          {STRINGS.settings.cameraEffectsLabel}
        </span>
        <div className="grid grid-cols-2 gap-2">
          {CAMERA_FX_ORDER.map((mode) => {
            const selected = settings.cameraEffects === mode;
            return (
              <button
                key={mode}
                type="button"
                data-testid={`settings-camera-effects-${mode}`}
                aria-pressed={selected}
                className="py-1.5 px-2 border text-xs font-semibold uppercase tracking-wider cursor-pointer"
                style={{
                  borderRadius: '4px',
                  backgroundColor: selected ? 'rgba(119, 199, 232, 0.16)' : 'rgba(16, 20, 24, 0.6)',
                  borderColor: selected ? 'var(--accent-tech)' : 'var(--border-hairline)',
                  color: selected ? 'var(--accent-tech)' : 'var(--text-primary)',
                }}
                onClick={() => onUpdate({ cameraEffects: mode })}
              >
                {STRINGS.settings.cameraEffectsModes[mode]}
              </button>
            );
          })}
        </div>
        <p className="m-0 text-xs" style={{ color: 'var(--text-secondary)' }}>
          {STRINGS.settings.cameraEffectsHint}
        </p>
      </section>
    </>
  );
}
