import React, { useId } from 'react';

interface SparklineProps {
  values: number[];
  /** Fill the area under the line with a fading gradient. */
  fill?: boolean;
  strokeWidth?: number;
  className?: string;
  label?: string;
}

/**
 * A small line chart that stretches to its container. Colour follows the trend:
 * gain colour when the last value is at or above the first, loss colour otherwise.
 */
const Sparkline: React.FC<SparklineProps> = ({ values, fill = false, strokeWidth = 1.6, className, label }) => {
  const id = useId().replace(/:/g, '');
  if (values.length < 2) return null;
  const w = 100, h = 40, pad = 2;
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const points = values.map((v, i) => `${((i / (values.length - 1)) * w).toFixed(2)},${(pad + (1 - (v - min) / span) * (h - pad * 2)).toFixed(2)}`);
  const color = values[values.length - 1] >= values[0] ? 'var(--gain)' : 'var(--loss)';
  return (
    <svg className={className} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" width="100%" height="100%"
      role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {fill && <>
        <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity=".16" /><stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient></defs>
        <path d={`M${points.join(' L')} L${w},${h} L0,${h}Z`} fill={`url(#${id})`} />
      </>}
      <path d={`M${points.join(' L')}`} fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
};

export default Sparkline;
