import { useId } from 'react';

/** Decorative lime area chart; stretches to its container. Oldest point first. */
export function Sparkline({ points }: { points: number[] }) {
  const gradientId = useId();
  if (points.length < 2) return null;

  const max = Math.max(...points);
  const range = max - Math.min(...points) || 1;
  const xy = points.map((p, i) => [(i / (points.length - 1)) * 100, 4 + ((max - p) / range) * 26]);
  let line = `M${xy[0][0]},${xy[0][1]}`;
  for (let i = 1; i < xy.length; i++) {
    const mid = (xy[i - 1][0] + xy[i][0]) / 2;
    line += ` C${mid},${xy[i - 1][1]} ${mid},${xy[i][1]} ${xy[i][0]},${xy[i][1]}`;
  }

  return (
    <svg className="sparkline" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--accent)" stopOpacity=".32" />
          <stop offset="1" stopColor="var(--accent)" stopOpacity=".04" />
        </linearGradient>
      </defs>
      <path d={`${line} L100,40 L0,40 Z`} fill={`url(#${gradientId})`} />
      <path d={line} fill="none" stroke="var(--accent)" strokeWidth="2" vectorEffect="non-scaling-stroke" opacity=".8" />
    </svg>
  );
}
