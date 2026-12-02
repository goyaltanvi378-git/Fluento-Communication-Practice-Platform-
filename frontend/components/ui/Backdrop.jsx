import { useMemo } from 'react';

/** Animated gradient blobs + subtle floating particles (pure CSS, GPU friendly). */
export default function Backdrop() {
  const particles = useMemo(
    () => Array.from({ length: 16 }, (_, i) => ({
      id: i,
      left: `${(i * 137) % 100}%`,
      size: 3 + ((i * 7) % 5),
      duration: 18 + ((i * 5) % 16),
      delay: -((i * 3) % 20),
    })),
    []
  );
  return (
    <div className="backdrop" aria-hidden="true">
      <div className="blob b1" />
      <div className="blob b2" />
      <div className="blob b3" />
      {particles.map((p) => (
        <span
          key={p.id}
          className="particle"
          style={{ left: p.left, bottom: '-10px', width: p.size, height: p.size, animationDuration: `${p.duration}s`, animationDelay: `${p.delay}s` }}
        />
      ))}
    </div>
  );
}
