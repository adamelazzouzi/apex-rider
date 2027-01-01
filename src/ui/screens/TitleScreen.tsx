import { BrandLogo } from '../components/BrandLogo';
import { STRINGS } from '../strings';

interface TitleScreenProps {
  hasProgress: boolean;
  onEnterPaddock: () => void;
  onOpenGarage: () => void;
  onOpenSettings: () => void;
  onOpenCredits: () => void;
  storageWarning?: boolean;
}

export function TitleScreen({
  hasProgress,
  onEnterPaddock,
  onOpenGarage,
  onOpenSettings,
  onOpenCredits,
  storageWarning,
}: TitleScreenProps) {
  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10 safe-pad pointer-events-none"
      style={{
        background:
          'linear-gradient(90deg, rgba(16,20,24,0.9) 0%, rgba(16,20,24,0.58) 42%, rgba(16,20,24,0.08) 78%, rgba(16,20,24,0) 100%)',
      }}
    >
      <div className="flex-1 flex flex-col justify-center max-w-lg pointer-events-auto">
        <BrandLogo />

        <div
          className="mt-4 flex flex-wrap items-center gap-2 text-sm"
          style={{ color: 'var(--text-secondary)' }}
        >
          <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
            {STRINGS.bikeModel}
          </span>
          <span aria-hidden="true">·</span>
          <span>{STRINGS.circuitMeta}</span>
        </div>

        <div className="mt-6 flex flex-col gap-3 max-w-xs">
          <button
            type="button"
            data-start="true"
            className="apex-btn apex-btn-primary text-2xl px-8 py-3.5 w-full"
            onClick={(e) => {
              e.currentTarget.blur();
              onEnterPaddock();
            }}
          >
            {hasProgress ? STRINGS.continueSeasonCta : STRINGS.startSeasonCta}
          </button>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              data-testid="open-garage-title"
              className="apex-btn apex-btn-secondary text-sm px-2 py-2.5"
              onClick={onOpenGarage}
            >
              {STRINGS.garageCta}
            </button>
            <button
              type="button"
              data-testid="open-settings-title"
              className="apex-btn apex-btn-secondary text-sm px-2 py-2.5"
              onClick={onOpenSettings}
            >
              {STRINGS.settingsCta}
            </button>
            <button
              type="button"
              data-testid="open-credits-title"
              className="apex-btn apex-btn-secondary text-sm px-2 py-2.5"
              onClick={onOpenCredits}
            >
              {STRINGS.creditsCta}
            </button>
          </div>
        </div>

        {storageWarning && (
          <p
            className="mt-4 mb-0 text-xs"
            role="status"
            style={{ color: 'var(--state-warning)' }}
          >
            {STRINGS.storageWarning}
          </p>
        )}

        <section
          className="mt-8 pt-4 border-t [@media(max-height:480px)]:hidden"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <h2
            className="font-display text-lg font-semibold tracking-wider uppercase m-0 mb-2.5"
            style={{ color: 'var(--text-secondary)' }}
          >
            {STRINGS.controlsTitle}
          </h2>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 m-0 text-sm">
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
        </section>
      </div>

      <div aria-hidden="true" />
    </div>
  );
}
