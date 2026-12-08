import React from 'react';

/**
 * 5.9 Universal Shimmer Skeleton Placeholders
 * Replaces harsh spinners with fluid, content-aware layout skeletons
 */
export const ShimmerSkeleton = ({ count = 4, type = 'card' }) => {
  if (type === 'table') {
    return (
      <div className="space-y-3 p-4 bg-white rounded-3xl border border-slate-200 shadow-xs animate-pulse">
        <div className="h-8 bg-slate-100 rounded-xl w-1/3 mb-4" />
        <div className="space-y-2">
          {Array.from({ length: count }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 py-3 border-b border-slate-100">
              <div className="h-4 bg-slate-200 rounded w-20" />
              <div className="h-4 bg-slate-100 rounded flex-1" />
              <div className="h-4 bg-slate-200 rounded w-24" />
              <div className="h-4 bg-slate-100 rounded w-16" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (type === 'stat') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="p-5 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="h-3 bg-slate-200 rounded w-24" />
              <div className="w-10 h-10 rounded-xl bg-slate-100" />
            </div>
            <div className="h-7 bg-slate-300 rounded w-32" />
            <div className="h-3 bg-slate-100 rounded w-20" />
          </div>
        ))}
      </div>
    );
  }

  // Default: Card grid
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="p-6 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-4">
          <div className="h-5 bg-slate-200 rounded-lg w-1/2" />
          <div className="h-10 bg-slate-100 rounded-xl w-full" />
          <div className="h-4 bg-slate-150 rounded w-3/4" />
          <div className="h-9 bg-slate-200 rounded-xl w-full" />
        </div>
      ))}
    </div>
  );
};
