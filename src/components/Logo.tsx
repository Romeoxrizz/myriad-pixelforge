export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <path
        d="M17 3.5C18.4 10.6 23.4 15.6 30.5 17C23.4 18.4 18.4 23.4 17 30.5C15.6 23.4 10.6 18.4 3.5 17C10.6 15.6 15.6 10.6 17 3.5Z"
        fill="currentColor"
      />
      <circle cx="30.5" cy="6" r="3.2" fill="#d7ff4f" />
    </svg>
  );
}

export function Logo({ href = '#/', compact = false }: { href?: string; compact?: boolean }) {
  return (
    <a className={`brand-lockup${compact ? ' compact' : ''}`} href={href} aria-label="MYRIAD PIXELFORGE home">
      <span className="brand-glyph">
        <LogoMark size={compact ? 22 : 27} />
      </span>
      {!compact && (
        <span className="brand-words">
          <strong>MYRIAD</strong>
          <span>PIXELFORGE</span>
        </span>
      )}
    </a>
  );
}
