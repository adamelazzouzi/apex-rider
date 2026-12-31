import { STRINGS } from '../strings';

interface WebGLFallbackProps {
  onRetry: () => void;
}

export function WebGLFallback({ onRetry }: WebGLFallbackProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center p-8 text-center"
      style={{ backgroundColor: 'var(--bg-main)' }}
      role="alert"
    >
      <div
        className="max-w-md p-6 border"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: 'var(--border-hairline)',
          borderRadius: '6px',
        }}
      >
        <h1 className="font-display text-3xl font-bold uppercase tracking-wide m-0 mb-3">
          {STRINGS.webglError.title}
        </h1>
        <p className="text-sm leading-relaxed m-0 mb-6" style={{ color: 'var(--text-secondary)' }}>
          {STRINGS.webglError.body}
        </p>
        <button type="button" className="apex-btn apex-btn-primary" onClick={onRetry}>
          {STRINGS.webglError.retry}
        </button>
      </div>
    </div>
  );
}
