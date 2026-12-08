import React from 'react';

export const TableSkeleton = ({ rows = 5, cols = 6 }) => {
  return (
    <div className="w-full animate-pulse p-4 space-y-3">
      {Array.from({ length: rows }).map((_, rIdx) => (
        <div key={rIdx} className="flex items-center gap-4 py-3 border-b border-slate-100 last:border-none">
          {Array.from({ length: cols }).map((_, cIdx) => (
            <div
              key={cIdx}
              className={`h-4 bg-slate-200/80 rounded-md ${
                cIdx === 0 ? 'w-24' : cIdx === 1 ? 'w-36' : 'flex-1'
              }`}
            />
          ))}
        </div>
      ))}
    </div>
  );
};
