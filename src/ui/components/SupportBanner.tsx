export interface SupportBannerProps {
  href: string;
  compact?: boolean;
}

/**
 * 60fps GPU-animated Patreon support banner:
 * - Crisp 1024px-sourced transparent HD AdShinobi mascot
 * - Pure vector SVG Hourglass <-> Pure vector SVG Official Patreon logo swap
 * - Offline bundled Poppins 700/800 HTML text ("Buy me time / Support me on Patreon")
 */
export function SupportBanner({ href, compact = false }: SupportBannerProps) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`shinobi-support-banner${compact ? ' is-compact' : ''}`}
      aria-label="Buy me time, Support me on Patreon"
      data-testid="link-patreon"
    >
      <span className="shinobi-support-stage" aria-hidden="true">
        {/* Prop 1: Pure Vector HD Hourglass with Emerald Sand */}
        <span className="shinobi-prop shinobi-prop-hourglass">
          <svg viewBox="0 0 44 58" className="shinobi-prop-svg">
            {/* Sparkles */}
            <g className="shinobi-sparkles" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round">
              <line x1="22" y1="3" x2="22" y2="8.5" />
              <line x1="12" y1="6.5" x2="15.5" y2="10.5" />
              <line x1="32" y1="6.5" x2="28.5" y2="10.5" />
            </g>
            {/* Hourglass tilted cleanly in hand */}
            <g transform="rotate(-11 22 35)">
              {/* Glass bulb outline + fill */}
              <path
                d="M12.5 18.5 C12.5 27.5 19.2 31.5 19.2 35 C19.2 38.5 12.5 42.5 12.5 51.5 L31.5 51.5 C31.5 42.5 24.8 38.5 24.8 35 C24.8 31.5 31.5 27.5 31.5 18.5 Z"
                fill="#E3F5FC"
                stroke="#111216"
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
              {/* Top emerald sand */}
              <path
                d="M15.4 24.5 Q22 26.2 28.6 24.5 C27.8 29.2 23.6 32.3 22 33.8 C20.4 32.3 16.2 29.2 15.4 24.5 Z"
                fill="#22C55E"
              />
              {/* Falling emerald sand drops */}
              <circle cx="22" cy="36.6" r="1.15" fill="#22C55E" />
              <circle cx="22" cy="40.1" r="1.25" fill="#22C55E" />
              {/* Bottom emerald sand pile */}
              <path
                d="M14.8 49.6 C16.2 46.2 19.4 42.8 22 42.3 C24.6 42.8 27.8 46.2 29.2 49.6 Z"
                fill="#22C55E"
              />
              {/* Glossy glass highlight */}
              <path
                d="M15.5 21.5 Q16 26.5 18.5 29"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeLinecap="round"
                opacity="0.85"
              />
              {/* Top & Bottom white caps */}
              <rect
                x="8.5"
                y="14"
                width="27"
                height="5.4"
                rx="2.7"
                fill="#FFFFFF"
                stroke="#111216"
                strokeWidth="2.8"
              />
              <rect
                x="8.5"
                y="50.4"
                width="27"
                height="5.4"
                rx="2.7"
                fill="#FFFFFF"
                stroke="#111216"
                strokeWidth="2.8"
              />
            </g>
          </svg>
        </span>

        {/* Prop 2: Official Pure Vector White Patreon Logo + Heart */}
        <span className="shinobi-prop shinobi-prop-patreon">
          <svg viewBox="0 0 46 58" className="shinobi-prop-svg">
            {/* Sparkles + Heart */}
            <g className="shinobi-sparkles" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round">
              <line x1="23" y1="2.5" x2="23" y2="6.5" />
              <line x1="12.5" y1="6.5" x2="15.5" y2="9.5" />
              <line x1="33.5" y1="6.5" x2="30.5" y2="9.5" />
            </g>
            <path
              className="shinobi-heart"
              d="M23 19.5 C23 19.5 17.6 15.8 17.6 12.6 C17.6 10.9 19 9.7 20.6 9.7 C21.6 9.7 22.5 10.3 23 11.1 C23.5 10.3 24.4 9.7 25.4 9.7 C27 9.7 28.4 10.9 28.4 12.6 C28.4 15.8 23 19.5 23 19.5 Z"
              fill="#FFFFFF"
            />
            {/* Exact Official Patreon Organic Mark */}
            <g transform="translate(8, 22) scale(1.28)">
              <path
                fill="#FFFFFF"
                d="M22.957 7.21c-.004-3.064-2.391-5.576-5.191-6.482c-3.478-1.125-8.064-.962-11.384.604C2.357 3.231 1.093 7.391 1.046 11.54c-.039 3.411.302 12.396 5.369 12.46c3.765.047 4.326-4.804 6.068-7.141c1.24-1.662 2.836-2.132 4.801-2.618c3.376-.836 5.678-3.501 5.673-7.031"
              />
            </g>
          </svg>
        </span>

        {/* Ultra-HD 1024px-sourced Transparent AdShinobi Mascot */}
        <img
          src="/icons/mascot-base-hd.png"
          alt=""
          className="shinobi-support-mascot"
        />
      </span>

      <span className="shinobi-support-copy">
        <span className="shinobi-support-title">Buy me time</span>
        <span className="shinobi-support-sub">Support me on Patreon</span>
      </span>
    </a>
  );
}
