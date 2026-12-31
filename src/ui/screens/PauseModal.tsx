import { useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { STRINGS } from '../strings';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onExit: () => void;
}

export function PauseModal({ onResume, onRestart, onExit }: PauseModalProps) {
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
