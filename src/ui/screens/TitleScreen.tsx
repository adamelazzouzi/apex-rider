import { BrandLogo } from '../components/BrandLogo';
import { STRINGS } from '../strings';

interface TitleScreenProps {
  onStart: () => void;
}

export function TitleScreen({ onStart }: TitleScreenProps) {
  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10 pointer-events-none"
      style={{
        background:
          'linear-gradient(90deg, rgba(16,20,24,0.88) 0%, rgba(16,20,24,0.58) 42%, rgba(16,20,24,0.08) 78%, rgba(16,20,24,0) 100%)',
      }}
    >
      <div className="flex-1 flex flex-col justify-center max-w-lg pointer-events-auto">
        <BrandLogo />

        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
          <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
            {STRINGS.circuitTitle}
          </span>
          <span aria-hidden="true">·</span>
          <span>{STRINGS.circuitMeta}</span>
        </div>

        <div className="mt-7">
          <button
            type="button"
            data-start="true"
            className="apex-btn apex-btn-primary text-2xl px-10 py-3.5"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
          >
            {STRINGS.playCta}
          </button>
        </div>

        <section className="mt-9 pt-5 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
          <h2
            className="font-display text-lg font-semibold tracking-wider uppercase m-0 mb-3"
            style={{ color: 'var(--text-secondary)' }}
          >
            {STRINGS.controlsTitle}
          </h2>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2.5 m-0 text-sm">
            {STRINGS.controlsKeyboard.map((item) => (
              <div key={item.keys} className="flex items-baseline gap-3">
                <dt
                  className="font-semibold tabular-nums whitespace-nowrap shrink-0"
                  style={{ color: 'var(--accent-tech)' }}
                >
                  {item.keys}
                </dt>
                <dd className="m-0 whitespace-nowrap" style={{ color: 'var(--text-primary)' }}>
                  {item.action}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 mb-0 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {STRINGS.controlsTouchNote}
          </p>
        </section>
      </div>

      <div aria-hidden="true" />
    </div>
  );
}
