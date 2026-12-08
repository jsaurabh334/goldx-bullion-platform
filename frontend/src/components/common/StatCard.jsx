import React from 'react';

const ICON_TONES = {
  blue: 'text-slate-600',
  navy: 'text-[#0f172a]',
  emerald: 'text-[#059669]',
  amber: 'text-[#b45309]',
  gold: 'text-[#b45309]',
  purple: 'text-slate-600',
  red: 'text-[#dc2626]',
};

export const StatCard = React.memo(({ title, value, subtext, icon: Icon, color = 'blue', trend, badge }) => {
  const iconTone = ICON_TONES[color] || 'text-slate-600';

  return (
    <div className="bg-white rounded-xl border border-[#e5e7eb] p-4 sm:p-5 stat-card-adaptive transition-colors hover:border-slate-300">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <span className="block truncate text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {title}
          </span>
          <div
            className="truncate font-mono text-xl font-semibold tracking-tight text-[#0b0f19] tabular-nums sm:text-2xl"
            title={String(value)}
          >
            {value}
          </div>
        </div>
        {Icon && (
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e5e7eb] bg-[#f9fafb] ${iconTone}`}
          >
            <Icon size={16} strokeWidth={1.75} />
          </div>
        )}
      </div>

      {(subtext || trend || badge) && (
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
          {subtext ? (
            <span className="truncate font-medium text-slate-500">{subtext}</span>
          ) : (
            <span />
          )}
          <div className="flex shrink-0 items-center gap-2">
            {trend && (
              <span
                className={`font-mono text-[11px] font-semibold tabular-nums ${
                  trend.startsWith('+') ? 'text-[#059669]' : 'text-[#dc2626]'
                }`}
              >
                {trend}
              </span>
            )}
            {badge && (
              <span className="rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                {badge}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
});

StatCard.displayName = 'StatCard';
