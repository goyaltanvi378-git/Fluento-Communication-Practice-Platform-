export default function Skeleton({ height = 20, width = '100%', radius, style }) {
  return <div className="skeleton" style={{ height, width, borderRadius: radius, ...style }} aria-hidden="true" />;
}

export function CardSkeleton({ lines = 3, height = 140 }) {
  return (
    <div className="glass col" aria-busy="true">
      <Skeleton height={20} width="40%" />
      <Skeleton height={height - 60} />
      {Array.from({ length: lines - 1 }).map((_, i) => <Skeleton key={i} height={14} width={`${90 - i * 15}%`} />)}
    </div>
  );
}
