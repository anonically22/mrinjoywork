export function Monogram({ size = 40, className = '', inverted = false }) {
  const mainColor = inverted ? '#F5EFE7' : 'currentColor';
  const accentColor = inverted ? 'rgba(245, 239, 231, 0.7)' : 'var(--color-blue)';

  return (
    <svg
      width={size}
      height={(size * 60) / 64}
      viewBox="18 20 64 60"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path d="M38 24H43V76H22V60H35V64.5H26.5V71.5H38V24Z" fill={mainColor} />
      <path d="M38 24C36.5 35.5 31 43.5 22 47.5V52.5C29.5 49.5 34.5 44.5 38 38V24Z" fill={mainColor} />
      <rect x="24.5" y="49.5" width="2.5" height="10.5" fill={mainColor} />
      <rect x="31.5" y="43.5" width="2.5" height="16.5" fill={mainColor} />
      <path d="M42.5 24L50.5 34L58.5 24H63V46.5H58.5V31.5L50.5 41.5L42.5 31.5V24Z" fill={mainColor} />
      <path d="M42.5 24C49.5 41.5 61.5 51.5 78 51.5V56.5C59.5 56.5 47.5 46.5 42.5 32.5V24Z" fill={mainColor} />
      <rect x="46.5" y="40" width="2.5" height="20" fill={mainColor} />
      <rect x="52.5" y="47.5" width="2.5" height="12.5" fill={mainColor} />
      <rect x="58.5" y="54.5" width="4.5" height="5.5" fill={mainColor} />
      <path d="M43 60H78V76H58.5V67H63V71.5H73.5V64.5H43V60Z" fill={mainColor} />
      <circle cx="71.5" cy="38.5" r="4.5" fill={accentColor} />
    </svg>
  );
}

export function CornerMarkers({ inverted = false }) {
  const color = inverted ? 'bg-cream/50' : 'bg-navy';
  return (
    <>
      <span aria-hidden="true" className={`absolute -top-1 -left-1 w-2 h-2 ${color}`} />
      <span aria-hidden="true" className={`absolute -top-1 -right-1 w-2 h-2 ${color}`} />
      <span aria-hidden="true" className={`absolute -bottom-1 -left-1 w-2 h-2 ${color}`} />
      <span aria-hidden="true" className={`absolute -bottom-1 -right-1 w-2 h-2 ${color}`} />
    </>
  );
}

export function WorkLogo({ variant = 'horizontal', size = 34, inverted = false, className = '' }) {
  if (variant === 'icon') {
    return <Monogram size={size} inverted={inverted} className={className} />;
  }

  if (variant === 'stacked') {
    return (
      <div className={`flex flex-col items-center ${className}`}>
        <Monogram size={size} inverted={inverted} className="text-navy" />
        <div className="flex flex-col items-center mt-3">
          <span
            className={`font-display font-extrabold text-xl tracking-tight leading-none ${
              inverted ? 'text-cream' : 'text-navy'
            }`}
          >
            MRINJOY WORK
          </span>
          <span
            className={`font-body font-medium text-[10px] tracking-[0.24em] uppercase leading-none mt-1.5 ${
              inverted ? 'text-cream/75' : 'text-blue'
            }`}
          >
            BY MRINJOY PARTNERS
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex items-center ${className}`}>
      <Monogram size={size} inverted={inverted} className={inverted ? 'text-cream' : 'text-navy'} />
      <div
        className={`w-px h-7 mx-3.5 ${inverted ? 'bg-cream/25' : 'bg-blue/25'}`}
      />
      <div className="flex flex-col items-start justify-center whitespace-nowrap">
        <span
          className={`font-display font-bold text-base tracking-tight leading-none ${
            inverted ? 'text-cream' : 'text-navy'
          }`}
        >
          MRINJOY WORK
        </span>
        <span
          className={`font-body font-medium text-[9px] tracking-[0.22em] uppercase leading-none mt-1 ${
            inverted ? 'text-cream/75' : 'text-blue'
          }`}
        >
          IP CASE MANAGER
        </span>
      </div>
    </div>
  );
}
