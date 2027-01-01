import { useState } from 'react';
import type {
  AssistProfileId,
  CameraMode,
  GameSettings,
  TouchButtonSize,
} from '../../game/core/types';
import { AudioQualitySettings } from '../components/AudioQualitySettings';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { STRINGS } from '../strings';

interface SettingsModalProps {
  settings: GameSettings;
  inPause: boolean;
  canResetProgress?: boolean;
  onChange: (next: GameSettings) => void;
  onResetProgress?: () => void;
  onClose: () => void;
}

const PROFILE_ORDER: AssistProfileId[] = ['assisted', 'standard', 'expert'];
const CAMERA_ORDER: CameraMode[] = ['chase', 'tank'];
const TOUCH_SIZES: TouchButtonSize[] = ['normal', 'large'];

export function SettingsModal({
  settings,
  inPause,
  canResetProgress = false,
  onChange,
  onResetProgress,
  onClose,
}: SettingsModalProps) {
  const [confirmingReset, setConfirmingReset] = useState(false);

  if (confirmingReset) {
    return (
      <ConfirmDialog
        title={STRINGS.settings.confirmResetTitle}
        body={STRINGS.settings.confirmResetBody}
        acceptLabel={STRINGS.settings.confirmResetAccept}
        cancelLabel={STRINGS.settings.back}
        onAccept={() => {
          setConfirmingReset(false);
          onResetProgress?.();
        }}
        onCancel={() => setConfirmingReset(false)}
      />
    );
  }

  const activeProfile = settings.assistProfile;
  const lineLockedOn = activeProfile === 'assisted';
  const lineLockedOff = activeProfile === 'expert';
  const update = (patch: Partial<GameSettings>): void => onChange({ ...settings, ...patch });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto"
      style={{ backgroundColor: 'rgba(10, 13, 16, 0.82)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div
        className="w-full max-w-lg max-h-[92vh] overflow-y-auto p-5 sm:p-6 border flex flex-col gap-4"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: 'var(--border-hairline)',
          borderRadius: '6px',
        }}
      >
        <div className="flex items-center justify-between gap-4 border-b pb-3" style={{ borderColor: 'var(--border-hairline)' }}>
          <h2 id="settings-title" className="font-display text-3xl font-bold uppercase tracking-wider m-0">
            {STRINGS.settings.title}
          </h2>
          <button type="button" className="apex-btn apex-btn-secondary text-sm px-4 py-1.5" onClick={onClose}>
            {STRINGS.settings.back}
          </button>
        </div>

        {/* Assist profile */}
        <section className="flex flex-col gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
            {STRINGS.settings.profileLabel}
          </span>
          <div className="grid grid-cols-3 gap-2">
            {PROFILE_ORDER.map((id) => {
              const selected = activeProfile === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`settings-profile-${id}`}
                  aria-pressed={selected}
                  className="py-2 px-2 border font-display text-lg font-bold uppercase tracking-wide cursor-pointer"
                  style={{
                    borderRadius: '4px',
                    backgroundColor: selected ? 'var(--accent-racing)' : 'rgba(16, 20, 24, 0.6)',
                    borderColor: selected ? 'var(--accent-racing)' : 'var(--border-hairline)',
                    color: selected ? '#101418' : 'var(--text-primary)',
                  }}
                  onClick={() => update({ assistProfile: id })}
                >
                  {STRINGS.settings.profiles[id].name}
                </button>
              );
            })}
          </div>
          <p className="m-0 text-xs" style={{ color: 'var(--text-secondary)' }}>
            {STRINGS.settings.profiles[activeProfile].desc}
          </p>
          {inPause && (
            <p className="m-0 text-xs" style={{ color: 'var(--state-warning)' }}>
              {STRINGS.settings.rivalNextRaceNote}
            </p>
          )}
        </section>

        {/* Steering sensitivity */}
        <section className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider">
            <label htmlFor="steering-sens" style={{ color: 'var(--text-secondary)' }}>
              {STRINGS.settings.sensitivityLabel}
            </label>
            <span className="tabular-nums text-sm" style={{ color: 'var(--accent-tech)' }}>
              {settings.steeringSensitivity.toFixed(2)}
            </span>
          </div>
          <input
            id="steering-sens"
            type="range"
            min={0.6}
            max={1.4}
            step={0.05}
            value={settings.steeringSensitivity}
            onChange={(e) => update({ steeringSensitivity: Number(e.target.value) })}
            className="w-full accent-[#FF5A36] cursor-pointer"
          />
        </section>

        {/* Camera */}
        <section className="grid grid-cols-2 gap-2">
          {CAMERA_ORDER.map((mode) => {
            const selected = settings.cameraMode === mode;
            return (
              <button
                key={mode}
                type="button"
                data-testid={`settings-camera-${mode}`}
                aria-pressed={selected}
                className="py-2 px-3 border text-sm font-semibold uppercase tracking-wide cursor-pointer"
                style={{
                  borderRadius: '4px',
                  backgroundColor: selected ? 'rgba(119, 199, 232, 0.16)' : 'rgba(16, 20, 24, 0.6)',
                  borderColor: selected ? 'var(--accent-tech)' : 'var(--border-hairline)',
                  color: selected ? 'var(--accent-tech)' : 'var(--text-primary)',
                }}
                onClick={() => update({ cameraMode: mode })}
              >
                {STRINGS.settings.cameras[mode]}
              </button>
            );
          })}
        </section>

        {/* Racing line */}
        <section className="flex items-center justify-between gap-4 border-t pt-3" style={{ borderColor: 'var(--border-hairline)' }}>
          <span className="text-sm font-medium">{STRINGS.settings.racingLineLabel}</span>
          {lineLockedOn && <span className="text-xs font-semibold" style={{ color: 'var(--state-success)' }}>{STRINGS.settings.racingLineAlways}</span>}
          {lineLockedOff && <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>{STRINGS.settings.racingLineDisabled}</span>}
          {!lineLockedOn && !lineLockedOff && (
            <button
              type="button"
              data-testid="settings-racing-line"
              aria-pressed={settings.showRacingLineInStandard}
              className="py-1 px-3.5 border text-xs font-semibold uppercase tracking-wider cursor-pointer"
              style={{
                borderRadius: '4px',
                backgroundColor: settings.showRacingLineInStandard ? 'rgba(131, 201, 154, 0.16)' : 'rgba(16, 20, 24, 0.6)',
                borderColor: settings.showRacingLineInStandard ? 'var(--state-success)' : 'var(--border-hairline)',
                color: settings.showRacingLineInStandard ? 'var(--state-success)' : 'var(--text-secondary)',
              }}
              onClick={() => update({ showRacingLineInStandard: !settings.showRacingLineInStandard })}
            >
              {settings.showRacingLineInStandard ? STRINGS.settings.racingLineOn : STRINGS.settings.racingLineOff}
            </button>
          )}
        </section>

        {/* Touch controls */}
        <section className="flex flex-col gap-2.5 border-t pt-3" style={{ borderColor: 'var(--border-hairline)' }}>
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm">{STRINGS.settings.invertPedalsLabel}</span>
            <button
              type="button"
              aria-pressed={settings.invertTouchPedals}
              className="py-1 px-3.5 border text-xs font-semibold uppercase tracking-wider cursor-pointer"
              style={{
                borderRadius: '4px',
                backgroundColor: settings.invertTouchPedals ? 'rgba(119, 199, 232, 0.16)' : 'rgba(16, 20, 24, 0.6)',
                borderColor: settings.invertTouchPedals ? 'var(--accent-tech)' : 'var(--border-hairline)',
                color: settings.invertTouchPedals ? 'var(--accent-tech)' : 'var(--text-secondary)',
              }}
              onClick={() => update({ invertTouchPedals: !settings.invertTouchPedals })}
            >
              {settings.invertTouchPedals ? STRINGS.settings.racingLineOn : STRINGS.settings.racingLineOff}
            </button>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm">{STRINGS.settings.touchSizeLabel}</span>
            <div className="flex gap-2">
              {TOUCH_SIZES.map((size) => {
                const selected = settings.touchButtonSize === size;
                return (
                  <button
                    key={size}
                    type="button"
                    aria-pressed={selected}
                    className="py-1 px-3 border text-xs font-semibold uppercase tracking-wider cursor-pointer"
                    style={{
                      borderRadius: '4px',
                      backgroundColor: selected ? 'rgba(119, 199, 232, 0.16)' : 'rgba(16, 20, 24, 0.6)',
                      borderColor: selected ? 'var(--accent-tech)' : 'var(--border-hairline)',
                      color: selected ? 'var(--accent-tech)' : 'var(--text-secondary)',
                    }}
                    onClick={() => update({ touchButtonSize: size })}
                  >
                    {STRINGS.settings.touchSizes[size]}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <AudioQualitySettings settings={settings} onUpdate={update} />

        {/* Confirmed Reset Campaign Progress */}
        {canResetProgress && onResetProgress && (
          <section className="border-t pt-3 flex items-center justify-between gap-3" style={{ borderColor: 'var(--border-hairline)' }}>
            <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              apexrider.save.v1
            </span>
            <button
              type="button"
              data-testid="settings-reset-progress"
              className="py-1.5 px-3.5 border text-xs font-semibold uppercase tracking-wider cursor-pointer"
              style={{
                borderRadius: '4px',
                borderColor: 'var(--accent-racing)',
                color: 'var(--accent-racing)',
                backgroundColor: 'rgba(255, 90, 54, 0.08)',
              }}
              onClick={() => setConfirmingReset(true)}
            >
              {STRINGS.settings.resetProgress}
            </button>
          </section>
        )}
      </div>
    </div>
  );
}
