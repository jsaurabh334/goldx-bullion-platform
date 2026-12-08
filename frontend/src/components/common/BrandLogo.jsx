import React, { useId } from 'react';

const SIZES = {
  sm: { icon: 30, title: 'text-[14px]', sub: 'text-[9px]', gap: 'gap-2' },
  md: { icon: 36, title: 'text-[16px]', sub: 'text-[10px]', gap: 'gap-2.5' },
  lg: { icon: 44, title: 'text-[20px]', sub: 'text-[11px]', gap: 'gap-3' },
};

/**
 * Custom Swiss-bullion octagonal precision vector mark & wordmark for GOLD FX.
 * Uses unique per-instance gradient IDs to prevent SVG clip/defs collisions.
 */
export const BrandLogo = ({
  variant = 'full',
  size = 'md',
  surface = 'light',
  subtitle = '',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const s = SIZES[size] || SIZES.md;
  const goldGrad = `gfx-gold-${uid}`;
  const innerGrad = `gfx-obsidian-${uid}`;
  const facetGrad = `gfx-facet-${uid}`;
  const isDark = surface === 'dark';

  return (
    <span className={`inline-flex items-center ${s.gap} select-none ${className}`}>
      <svg
        width={s.icon}
        height={s.icon}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 drop-shadow-[0_1px_2px_rgba(180,83,9,0.22)] transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={goldGrad} x1="6" y1="4" x2="42" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FEF3C7" />
            <stop offset="32%" stopColor="#F59E0B" />
            <stop offset="72%" stopColor="#D97706" />
            <stop offset="100%" stopColor="#92400E" />
          </linearGradient>
          <linearGradient id={innerGrad} x1="8" y1="6" x2="40" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1E293B" />
            <stop offset="100%" stopColor="#090D16" />
          </linearGradient>
          <linearGradient id={facetGrad} x1="14" y1="12" x2="34" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="55%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#B45309" />
          </linearGradient>
        </defs>

        {/* Outer Bullion Octagonal Frame */}
        <polygon
          points="15,3 33,3 45,15 45,33 33,45 15,45 3,33 3,15"
          fill={`url(#${innerGrad})`}
          stroke={`url(#${goldGrad})`}
          strokeWidth="2.2"
        />

        {/* Hairline Internal Bevel */}
        <polygon
          points="16.5,6.5 31.5,6.5 41.5,16.5 41.5,31.5 31.5,41.5 16.5,41.5 6.5,31.5 6.5,16.5"
          fill="none"
          stroke="#FDE68A"
          strokeOpacity="0.22"
          strokeWidth="0.9"
        />

        {/* Precision Geometric Vault 'G' + Bullion Ingot Bar */}
        <path
          d="M31 16.8C29.1 14.9 26.6 13.8 23.7 13.8C17.8 13.8 13.4 18.2 13.4 24C13.4 29.8 17.8 34.2 23.8 34.2C28.8 34.2 32.8 31.1 33.9 26.5H24.2V22.9H34.4"
          stroke={`url(#${facetGrad})`}
          strokeWidth="3.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Crown Prism Accent Node */}
        <polygon
          points="33.5,13 36,15.5 33.5,18 31,15.5"
          fill="#FEF3C7"
        />
      </svg>

      {variant === 'full' && (
        <span className="flex flex-col leading-none">
          <span
            className={`font-['Space_Grotesk',sans-serif] font-bold tracking-tight ${s.title} ${
              isDark ? 'text-white' : 'text-[#0b0f19]'
            }`}
          >
            GOLD{' '}
            <span className="bg-gradient-to-r from-[#d97706] via-[#f59e0b] to-[#b45309] bg-clip-text text-transparent font-extrabold">
              FX
            </span>
          </span>
          {subtitle && (
            <span
              className={`font-semibold uppercase tracking-[0.14em] mt-0.5 ${s.sub} ${
                isDark ? 'text-amber-300/80' : 'text-amber-800/75'
              }`}
            >
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
};
