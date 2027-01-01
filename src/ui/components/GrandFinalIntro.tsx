import { Flag } from 'lucide-react';
import { STRINGS } from '../strings';

interface GrandFinalIntroProps {
  eventName: string;
  progress: number;
  onSkip: () => void;
}

/**
 * Sober broadcast lower-third overlay shown during the short skippable Grand Final (#10) grid intro.
 */
export function GrandFinalIntro({ eventName, progress, onSkip }: GrandFinalIntroProps) {
  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10 safe-pad cursor-pointer"
      role="region"
      aria-label={eventName}
      onClick={onSkip}
    >
      <div className="flex items-start justify-between gap-4">
        <div
          className="px-4 py-2 border-l-4"
          style={{
            backgroundColor: 'rgba(16, 20, 24, 0.84)',
            borderColor: '#F2B84B',
          }}
        >
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest" style={{ color: '#F2B84B' }}>
            <Flag size={14} aria-hidden="true" />
            <span>{STRINGS.grandFinalIntro.broadcastTag}</span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold uppercase tracking-wide m-0 mt-0.5" style={{ color: 'var(--text-primary)' }}>
            {eventName}
          </h1>
          <p className="text-xs sm:text-sm m-0 mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            {STRINGS.grandFinalIntro.subtitle}
          </p>
        </div>

        <button
          type="button"
          data-testid="intro-skip"
          className="apex-btn apex-btn-secondary text-sm px-5 py-2.5"
          onClick={(e) => {
            e.stopPropagation();
            onSkip();
          }}
        >
          {STRINGS.grandFinalIntro.skip}
        </button>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div
          className="px-4 py-2 border-l-4 transition-opacity duration-300"
          style={{
            backgroundColor: 'rgba(16, 20, 24, 0.88)',
            borderColor: 'var(--accent-racing)',
            opacity: 1,
          }}
        >
          <div className="font-display text-xl sm:text-2xl font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
            {STRINGS.grandFinalIntro.pilotCallout}
          </div>
          <div className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            {STRINGS.grandFinalIntro.skipHint}
          </div>
        </div>

        <div className="w-40 sm:w-56 h-1 overflow-hidden" style={{ backgroundColor: 'rgba(242, 244, 245, 0.2)' }}>
          <div
            className="h-full"
            style={{
              width: `${Math.min(100, Math.round(progress * 100))}%`,
              backgroundColor: '#F2B84B',
            }}
          />
        </div>
      </div>
    </div>
  );
}
