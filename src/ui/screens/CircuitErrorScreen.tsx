import { AlertTriangle } from 'lucide-react';
import { STRINGS } from '../strings';

interface CircuitErrorScreenProps {
  onRetry: () => void;
  onBackToPaddock: () => void;
}

export function CircuitErrorScreen({ onRetry, onBackToPaddock }: CircuitErrorScreenProps) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(16, 20, 24, 0.92)' }}
      role="alertdialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-md p-6 border flex flex-col gap-4"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: 'var(--state-warning)',
          borderRadius: '6px',
        }}
      >
        <div className="flex items-center gap-2.5" style={{ color: 'var(--state-warning)' }}>
          <AlertTriangle size={24} aria-hidden="true" />
          <h1 className="font-display text-3xl font-bold uppercase m-0">
            {STRINGS.circuitError.title}
          </h1>
        </div>
        <p className="m-0 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          {STRINGS.circuitError.body}
        </p>
        <div className="flex flex-wrap justify-end gap-3 mt-2">
          <button type="button" className="apex-btn apex-btn-secondary" onClick={onBackToPaddock}>
            {STRINGS.circuitError.backToPaddock}
          </button>
          <button type="button" className="apex-btn apex-btn-primary" onClick={onRetry}>
            {STRINGS.circuitError.retry}
          </button>
        </div>
      </div>
    </div>
  );
}
