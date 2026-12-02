import { useCallback, useEffect, useRef, useState } from 'react';

/** Simple second-based countdown. Calls onDone once when it reaches 0. */
export default function useCountdown(initialSeconds, onDone) {
  const [left, setLeft] = useState(initialSeconds);
  const [running, setRunning] = useState(false);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => {
      setLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          setRunning(false);
          setTimeout(() => doneRef.current && doneRef.current(), 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  const start = useCallback((seconds) => {
    if (typeof seconds === 'number') setLeft(seconds);
    setRunning(true);
  }, []);
  const pause = useCallback(() => setRunning(false), []);
  const resume = useCallback(() => setRunning(true), []);
  const reset = useCallback((seconds) => {
    setRunning(false);
    setLeft(typeof seconds === 'number' ? seconds : initialSeconds);
  }, [initialSeconds]);

  return { left, running, start, pause, resume, reset };
}
