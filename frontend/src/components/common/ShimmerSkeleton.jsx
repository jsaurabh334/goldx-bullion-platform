import React from 'react';

/**
 * 5.9 Universal Shimmer Skeleton Placeholders
 * Replaces harsh spinners with fluid, content-aware layout skeletons
 */
export const ShimmerSkeleton = ({ count = 4, type = 'card' }) => {
  if (type === 'table') {
    return (
      <div className="space-y-3 p-4 bg-white rounded-xl border border-[#e7dec7] shadow-xs animate-pulse">
        <div className="h-8 bg-[#f7f2e4] rounded-xl w-1/3 mb-4" />
        <div className="space-y-2">
          {Array.from({ length: count }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 py-3 border-b border-[#f2ecdc]">
              <div className="h-4 bg-[#efe7d3] rounded w-20" />
              <div className="h-4 bg-[#f7f2e4] rounded flex-1" />
              <div className="h-4 bg-[#efe7d3] rounded w-24" />
              <div className="h-4 bg-[#f7f2e4] rounded w-16" />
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
          <div key={i} className="p-5 rounded-xl bg-white border border-[#e7dec7] shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="h-3 bg-[#efe7d3] rounded w-24" />
              <div className="w-9 h-9 rounded-lg bg-[#fcfaf5]" />
            </div>
            <div className="h-7 bg-[#e7dec7] rounded w-32" />
            <div className="h-3 bg-[#f7f2e4] rounded w-20" />
          </div>
        ))}
      </div>
    );
  }

  // Default: Card grid
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="p-6 rounded-xl bg-white border border-[#e7dec7] shadow-xs space-y-4">
          <div className="h-5 bg-[#efe7d3] rounded-lg w-1/2" />
          <div className="h-10 bg-[#fcfaf5] rounded-xl w-full" />
          <div className="h-4 bg-[#f7f2e4] rounded w-3/4" />
          <div className="h-9 bg-[#efe7d3] rounded-xl w-full" />
        </div>
      ))}
    </div>
  );
};
