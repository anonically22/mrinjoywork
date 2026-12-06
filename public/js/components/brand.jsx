export function Monogram({ size = 40, className = '', inverted = false }) {
  const mainColor = inverted ? '#FFFFFF' : 'currentColor';
  const accentColor = '#C9A96E';

  return (
    <svg
      width={size}
      height={(size * 250) / 180}
      viewBox="0 0 200 270"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <g transform="translate(10, 10)">
        <path
          d="M100 20 C45 20 20 60 20 105 L20 250 L180 250 L180 105 C180 60 155 20 100 20Z"
          stroke={mainColor}
          strokeWidth="8"
          fill="none"
        />
        <circle cx="135" cy="80" r="16" fill={accentColor} />
        <line x1="100" y1="75" x2="100" y2="150" stroke={mainColor} strokeWidth="8" strokeLinecap="round" />
        <line x1="100" y1="85" x2="35" y2="130" stroke={mainColor} strokeWidth="5" />
        <line x1="100" y1="95" x2="35" y2="145" stroke={mainColor} strokeWidth="5" />
        <line x1="100" y1="105" x2="35" y2="160" stroke={mainColor} strokeWidth="5" />
        <line x1="100" y1="85" x2="165" y2="130" stroke={mainColor} strokeWidth="5" />
        <line x1="100" y1="95" x2="165" y2="145" stroke={mainColor} strokeWidth="5" />
        <line x1="100" y1="105" x2="165" y2="160" stroke={mainColor} strokeWidth="5" />
        <line x1="20" y1="165" x2="180" y2="165" stroke={mainColor} strokeWidth="6" />
        <path
          d="M75 250 L75 190 C75 165 90 150 100 150 C110 150 125 165 125 190 L125 250"
          stroke={mainColor}
          strokeWidth="8"
          fill="none"
        />
        <line x1="50" y1="250" x2="50" y2="200" stroke={mainColor} strokeWidth="12" strokeLinecap="round" />
        <line x1="150" y1="250" x2="150" y2="200" stroke={mainColor} strokeWidth="12" strokeLinecap="round" />
        <path
          d="M88 250 L88 210 C88 195 95 185 100 185 C105 185 112 195 112 210 L112 250"
          stroke={mainColor}
          strokeWidth="5"
          fill="none"
        />
      </g>
    </svg>
  );
}

export function WorkLogo({ variant = 'horizontal', size = 32, inverted = false, className = '' }) {
  if (variant === 'icon') {
    return <Monogram size={size} inverted={inverted} className={className} />;
  }

  if (variant === 'stacked') {
    return (
      <div className={`flex flex-col items-center ${className}`}>
        <Monogram size={size} inverted={inverted} />
        <div className="flex flex-col items-center mt-2.5">
          <span
            className={`font-display font-semibold text-lg tracking-widest leading-none ${
              inverted ? 'text-white' : 'text-parchment'
            }`}
          >
            MRINJOY WORK
          </span>
          <span className="font-mono text-[10px] tracking-[0.35em] uppercase leading-none mt-1.5 text-gold">
            BY MRINJOY PARTNERS
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex items-center ${className}`}>
      <Monogram size={size} inverted={inverted} />
      <div className="w-px h-7 bg-gold/30 mx-3.5" />
      <div className="flex flex-col items-start justify-center whitespace-nowrap">
        <span
          className={`font-display font-semibold text-base tracking-widest leading-none ${
            inverted ? 'text-white' : 'text-parchment'
          }`}
        >
          MRINJOY WORK
        </span>
        <span className="font-mono text-[9px] tracking-[0.28em] uppercase leading-none mt-1 text-gold">
          IP CASE MANAGER
        </span>
      </div>
    </div>
  );
}
