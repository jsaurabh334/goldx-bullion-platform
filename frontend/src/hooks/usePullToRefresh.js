import { useState, useEffect } from 'react';

/**
 * usePullToRefresh: Touch gesture listener for mobile pull-to-refresh
 * Triggers onRefresh callback when user pulls down at top of page (scrollY === 0)
 */
export const usePullToRefresh = (onRefresh) => {
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    let startY = 0;
    let currentY = 0;
    let isTracking = false;

    const handleTouchStart = (e) => {
      if (window.scrollY === 0 && e.touches.length === 1) {
        startY = e.touches[0].clientY;
        isTracking = true;
      }
    };

    const handleTouchMove = (e) => {
      if (!isTracking || window.scrollY > 0) return;
      currentY = e.touches[0].clientY;
      const distance = currentY - startY;
      if (distance > 0) {
        // Apply friction to pull distance
        const friction = Math.min(80, distance * 0.4);
        setPullDistance(friction);
      }
    };

    const handleTouchEnd = async () => {
      if (!isTracking) return;
      isTracking = false;

      if (pullDistance >= 50 && onRefresh && !isRefreshing) {
        setIsRefreshing(true);
        setPullDistance(50);
        try {
          await onRefresh();
        } finally {
          setIsRefreshing(false);
          setPullDistance(0);
        }
      } else {
        setPullDistance(0);
      }
    };

    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd);

    return () => {
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
    };
  }, [pullDistance, isRefreshing, onRefresh]);

  return { pullDistance, isRefreshing };
};
