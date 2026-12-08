import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

/**
 * MobileCardAccordion: Wraps dense cards on mobile viewports with a sleek collapsible accordion header
 * On desktop (md+), children are always expanded automatically.
 */
export const MobileCardAccordion = ({ title, subtitle, badge, children, defaultOpen = false, icon: Icon }) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden transition-all">
      {/* Header toggle on mobile, static header on desktop */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full p-4 sm:p-5 flex items-center justify-between text-left md:cursor-default"
      >
        <div className="flex items-center gap-3">
          {Icon && (
            <div className="w-10 h-10 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-700 shrink-0">
              <Icon size={18} />
            </div>
          )}
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 font-['Space_Grotesk']">
              {title}
            </h3>
            {subtitle && (
              <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {badge}
          <div className="md:hidden text-slate-400 p-1">
            <ChevronDown
              size={18}
              className={`transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
            />
          </div>
        </div>
      </button>

      {/* Body: Hidden on mobile when collapsed, always shown on md+ */}
      <div className={`border-t border-slate-100 ${isOpen ? 'block' : 'hidden md:block'}`}>
        <div className="p-4 sm:p-5">{children}</div>
      </div>
    </div>
  );
};
