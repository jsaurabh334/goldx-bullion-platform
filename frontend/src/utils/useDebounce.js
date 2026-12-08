import { useState, useEffect } from 'react';

/**
 * Custom hook to debounce fast-changing state (e.g. search input fields)
 * Delays updating the debounced value until after the specified delay in ms.
 */
export const useDebounce = (value, delay = 200) => {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
};
