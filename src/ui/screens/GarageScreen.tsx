import type { AssistProfileId, CameraMode, GameSettings } from '../../game/core/types';
import { STRINGS } from '../strings';

interface GarageScreenProps {
  settings: GameSettings;
  onChangeSettings: (next: GameSettings) => void;
  onBack: () => void;
}

const PROFILES: AssistProfileId[] = ['assisted', 'standard', 'expert'];
const CAMERAS: CameraMode[] = ['chase', 'tank'];

export function GarageScreen({ settings, onChangeSettings, onBack }: GarageScreenProps) {
  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-8 pointer-events-none"
      style={{
        background:
          'linear-gradient(90deg, rgba(16,20,24,0.88) 0%, rgba(16,20,24,0.42) 38%, rgba(16,20,24,0) 70%)',
      }}
    >
      <div className="flex items-start justify-between gap-4 pointer-events-auto">
        <div>
          <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase tracking-wider m-0">
            {STRINGS.garage.title}
          </h1>
          <div className="mt-1 text-sm font-semibold" style={{ color: 'var(--accent-racing)' }}>
            {STRINGS.bikeModel} · #{STRINGS.pilotNumber}
          </div>
        </div>
        <button type="button" className="apex-btn apex-btn-secondary text-sm px-4 py-2" onClick={onBack}>
          {STRINGS.garage.back}
        </button>
      </div>

      <div
        className="max-w-sm p-4 border flex flex-col gap-4 pointer-events-auto"
        style={{
          backgroundColor: 'rgba(27, 35, 43, 0.9)',
          borderColor: 'var(--border-hairline)',
          borderRadius: '6px',
        }}
      >
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
            {STRINGS.garage.categoryLabel}
          </div>
          <div className="font-display text-2xl font-bold uppercase">{STRINGS.bikeCategory}</div>
          <p className="m-0 mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {STRINGS.garage.specsNote}
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
            {STRINGS.garage.profileLabel}
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {PROFILES.map((id) => {
              const selected = settings.assistProfile === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={selected}
                  className="py-1.5 px-1 border font-display text-sm font-bold uppercase cursor-pointer"
                  style={{
                    borderRadius: '4px',
                    backgroundColor: selected ? 'var(--accent-racing)' : 'rgba(16, 20, 24, 0.65)',
                    borderColor: selected ? 'var(--accent-racing)' : 'var(--border-hairline)',
                    color: selected ? '#101418' : 'var(--text-primary)',
                  }}
                  onClick={() => onChangeSettings({ ...settings, assistProfile: id })}
                >
                  {STRINGS.settings.profiles[id].name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
            {STRINGS.garage.cameraLabel}
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {CAMERAS.map((mode) => {
              const selected = settings.cameraMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={selected}
                  className="py-1.5 px-2 border text-xs font-semibold uppercase tracking-wide cursor-pointer"
                  style={{
                    borderRadius: '4px',
                    backgroundColor: selected ? 'rgba(119, 199, 232, 0.16)' : 'rgba(16, 20, 24, 0.65)',
                    borderColor: selected ? 'var(--accent-tech)' : 'var(--border-hairline)',
                    color: selected ? 'var(--accent-tech)' : 'var(--text-primary)',
                  }}
                  onClick={() => onChangeSettings({ ...settings, cameraMode: mode })}
                >
                  {STRINGS.settings.cameras[mode]}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
