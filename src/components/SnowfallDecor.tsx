import React from 'react';

const FLAKES = [
  { left: '6%', size: 5, duration: '18s', delay: '0s' },
  { left: '16%', size: 4, duration: '22s', delay: '-5s' },
  { left: '28%', size: 6, duration: '16s', delay: '-9s' },
  { left: '42%', size: 4, duration: '20s', delay: '-3s' },
  { left: '58%', size: 5, duration: '19s', delay: '-12s' },
  { left: '72%', size: 4, duration: '23s', delay: '-7s' },
  { left: '84%', size: 6, duration: '17s', delay: '-14s' },
  { left: '93%', size: 4, duration: '21s', delay: '-4s' },
];

export function SnowfallDecor() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-0"
    >
      {FLAKES.map((flake, idx) => (
        <span
          key={idx}
          className="snowflake absolute top-0 rounded-full bg-[#C9A227]/30"
          style={
            {
              left: flake.left,
              width: `${flake.size}px`,
              height: `${flake.size}px`,
              '--snow-duration': flake.duration,
              '--snow-delay': flake.delay,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
