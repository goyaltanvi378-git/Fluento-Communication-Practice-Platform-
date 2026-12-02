import { useCallback, useEffect, useRef, useState } from 'react';

/** useState backed by localStorage (JSON). Safe against private-mode / quota errors. */
export default function useLocalStorage(key, initialValue) {
  const initialRef = useRef(initialValue);
  const [value, setValue] = useState(() => {
    try {
      const raw = window.localStorage.getItem(key);
      return raw !== null ? JSON.parse(raw) : initialRef.current;
    } catch {
      return initialRef.current;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage unavailable - ignore, app keeps working in memory */
    }
  }, [key, value]);

  const reset = useCallback(() => setValue(initialRef.current), []);
  return [value, setValue, reset];
}
