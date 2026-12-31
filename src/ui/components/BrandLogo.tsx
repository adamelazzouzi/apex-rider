export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3" aria-label="APEX RIDER">
      <svg
        width={compact ? 36 : 48}
        height={compact ? 32 : 42}
        viewBox="0 0 48 42"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <polygon points="24,2 45,38 35,38 24,18 13,38 3,38" fill="#FF5A36" />
        <polygon points="24,22 31,38 17,38" fill="#F2F4F5" />
      </svg>
      <span
        className={`font-display font-bold tracking-wider uppercase leading-none ${
          compact ? 'text-2xl' : 'text-5xl sm:text-6xl'
        }`}
        style={{ color: 'var(--text-primary)' }}
      >
        APEX <span style={{ color: 'var(--accent-racing)' }}>RIDER</span>
      </span>
    </div>
  );
}
