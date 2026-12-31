interface ConfirmDialogProps {
  title: string;
  body: string;
  acceptLabel: string;
  cancelLabel: string;
  danger?: boolean;
  onAccept: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  title,
  body,
  acceptLabel,
  cancelLabel,
  danger = true,
  onAccept,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10, 13, 16, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
    >
      <div
        className="w-full max-w-md p-6 border"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: 'var(--border-hairline)',
          borderRadius: '6px',
        }}
      >
        <h2 id="confirm-title" className="font-display text-2xl font-bold tracking-wide m-0 mb-2">
          {title}
        </h2>
        <p className="text-sm leading-relaxed m-0 mb-6" style={{ color: 'var(--text-secondary)' }}>
          {body}
        </p>
        <div className="flex flex-wrap items-center justify-end gap-3">
          <button type="button" className="apex-btn apex-btn-secondary" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`apex-btn ${danger ? 'apex-btn-danger' : 'apex-btn-primary'}`}
            onClick={onAccept}
          >
            {acceptLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
