export function AnimatedDentalBackdrop() {
  return (
    <div className="public-dental-backdrop" aria-hidden="true">
      <svg viewBox="0 0 900 700" role="presentation">
        <defs>
          <linearGradient id="publicToothFill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.8" />
            <stop offset="48%" stopColor="#C7D2FE" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#7c6ff0" stopOpacity="0.2" />
          </linearGradient>
          <linearGradient id="publicDentalLine" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#4F46E5" stopOpacity="0" />
            <stop offset="50%" stopColor="#3B82F6" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#7c6ff0" stopOpacity="0" />
          </linearGradient>
          <filter id="publicDentalGlow">
            <feGaussianBlur stdDeviation="7" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>

        <g className="public-dental-orbit">
          <ellipse cx="560" cy="365" rx="255" ry="118" fill="none" stroke="url(#publicDentalLine)" strokeWidth="2" strokeDasharray="8 12" />
          <ellipse cx="560" cy="365" rx="190" ry="245" fill="none" stroke="url(#publicDentalLine)" strokeWidth="1.5" strokeDasharray="4 14" />
          <circle cx="315" cy="340" r="6" fill="#4F46E5" filter="url(#publicDentalGlow)" />
          <circle cx="748" cy="255" r="5" fill="#7c6ff0" filter="url(#publicDentalGlow)" />
          <circle cx="665" cy="530" r="4" fill="#3B82F6" filter="url(#publicDentalGlow)" />
        </g>

        <path
          className="public-dental-tooth"
          d="M480 178 C520 145 561 160 585 172 C610 160 651 145 691 178 C754 230 720 322 688 377 C656 432 658 534 617 558 C580 579 580 469 556 443 C531 469 532 579 495 558 C454 534 456 432 424 377 C392 322 417 230 480 178 Z"
          fill="url(#publicToothFill)"
          stroke="rgba(79, 70, 229,0.5)"
          strokeWidth="2"
        />
        <path className="public-dental-scan" d="M360 280 C470 230 650 232 770 286" fill="none" stroke="url(#publicDentalLine)" strokeWidth="3" />
        <path className="public-dental-scan public-dental-scan-delay" d="M340 412 C470 360 665 366 790 424" fill="none" stroke="url(#publicDentalLine)" strokeWidth="2" />
      </svg>
    </div>
  );
}
