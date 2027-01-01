import { useState } from 'react';
import type { CameraMode } from '../../game/core/types';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { STRINGS } from '../strings';

interface PauseModalProps {
  cameraMode: CameraMode;
  onResume: () => void;
  onToggleCamera: () => void;
  onOpenSettings: () => void;
  onRestart: () => void;
  onExit: () => void;
}

export function PauseModal({
  cameraMode,
  onResume,
  onToggleCamera,
  onOpenSettings,
  onRestart,
  onExit,
}: PauseModalProps) {
  const [confirming, setConfirming] = useState<'restart' | 'exit' | null>(null);

  if (confirming === 'restart') {
    return (
      <ConfirmDialog
        title={STRINGS.pause.confirmRestartTitle}
        body={STRINGS.pause.confirmRestartBody}
        acceptLabel={STRINGS.pause.confirmRestartAccept}
        cancelLabel={STRINGS.pause.confirmCancel}
        onAccept={() => {
          setConfirming(null);
          onRestart();
        }}
        onCancel={() => setConfirming(null)}
      />
    );
  }

  if (confirming === 'exit') {
    return (
      <ConfirmDialog
        title={STRINGS.pause.confirmExitTitle}
        body={STRINGS.pause.confirmExitBody}
        acceptLabel={STRINGS.pause.confirmExitAccept}
        cancelLabel={STRINGS.pause.confirmCancel}
        onAccept={() => {
          setConfirming(null);
          onExit();
        }}
        onCancel={() => setConfirming(null)}
      />
    );
  }

  const cameraName = STRINGS.settings.cameras[cameraMode];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10, 13, 16, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div
        className="w-full max-w-sm p-6 border flex flex-col gap-3"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: 'var(--border-hairline)',
          borderRadius: '6px',
        }}
      >
        <h2
          id="pause-title"
          className="font-display text-3xl font-bold uppercase tracking-wider m-0 mb-2 text-center"
        >
          {STRINGS.pause.title}
        </h2>

        <button type="button" className="apex-btn apex-btn-primary w-full" onClick={onResume}>
          {STRINGS.pause.resume}
        </button>
        <button
          type="button"
          data-testid="pause-camera-toggle"
          className="apex-btn apex-btn-secondary w-full"
          onClick={onToggleCamera}
        >
          {STRINGS.pause.cameraLabel(cameraName)}
        </button>
        <button
          type="button"
          data-testid="open-settings-pause"
          className="apex-btn apex-btn-secondary w-full"
          onClick={onOpenSettings}
        >
          {STRINGS.pause.settings}
        </button>
        <button
          type="button"
          className="apex-btn apex-btn-secondary w-full"
          onClick={() => setConfirming('restart')}
        >
          {STRINGS.pause.restart}
        </button>
        <button
          type="button"
          className="apex-btn apex-btn-secondary w-full"
          onClick={() => setConfirming('exit')}
        >
          {STRINGS.pause.exit}
        </button>
      </div>
    </div>
  );
}
