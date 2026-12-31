import { RotateCw } from 'lucide-react';
import { STRINGS } from '../strings';

export function RotateOverlay() {
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center p-8 text-center"
      style={{ backgroundColor: 'var(--bg-main)' }}
      role="alert"
    >
      <RotateCw size={44} style={{ color: 'var(--accent-racing)' }} aria-hidden="true" />
      <h1 className="font-display text-3xl font-bold uppercase tracking-wide mt-5 mb-2">
        {STRINGS.rotate.title}
      </h1>
      <p className="text-sm max-w-xs m-0 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
        {STRINGS.rotate.body}
      </p>
    </div>
  );
}
