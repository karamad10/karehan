import { useEffect, useState } from "react";

/** Returns `value` after it has been stable for `delayMs`. Used to avoid firing
 * a query on every keystroke/tap while editing filters. */
export function useDebouncedValue<T>(value: T, delayMs = 350): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}
