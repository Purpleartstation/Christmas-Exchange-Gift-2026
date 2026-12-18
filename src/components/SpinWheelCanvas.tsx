import React, { useEffect, useMemo, useRef, useState } from 'react';

interface WheelParticipant {
  label: string;
}

interface SpinWheelCanvasProps {
  names: string[];
  targetName: string | null;
  isSpinning: boolean;
  canSpin: boolean;
  spinButtonLabel: string;
  onSpinClick: () => void;
  onSpinAnimationEnd?: () => void;
  disabledReason?: string | null;
}

const SLICE_COLORS = [
  { fill: '#1B4332', text: '#FFFFFF' },
  { fill: '#9B2226', text: '#FFFFFF' },
  { fill: '#F3EFEA', text: '#1C1917' },
  { fill: '#2D6A4F', text: '#FFFFFF' },
  { fill: '#C9A227', text: '#1C1917' },
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeSlice(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return [
    'M',
    cx,
    cy,
    'L',
    start.x,
    start.y,
    'A',
    r,
    r,
    0,
    largeArcFlag,
    0,
    end.x,
    end.y,
    'Z',
  ].join(' ');
}

export function SpinWheelCanvas({
  names,
  targetName,
  isSpinning,
  canSpin,
  spinButtonLabel,
  onSpinClick,
  onSpinAnimationEnd,
  disabledReason,
}: SpinWheelCanvasProps) {
  const [rotation, setRotation] = useState(0);
  const rotationRef = useRef(0);
  const lastTargetRef = useRef<string | null>(null);

  const slices: WheelParticipant[] = useMemo(() => {
    const clean = names.map((n) => n.trim()).filter(Boolean);
    if (clean.length === 0) return [{ label: 'Waiting for participants' }];
    return clean.map((label) => ({ label }));
  }, [names]);

  useEffect(() => {
    if (!isSpinning || !targetName) return;
    if (lastTargetRef.current === `${targetName}-${slices.length}`) {
      // Allow subsequent turns if targetName updates or resets
    }

    const idx = slices.findIndex(
      (s) => s.label.toLowerCase() === targetName.trim().toLowerCase()
    );
    const targetIndex = idx >= 0 ? idx : 0;
    const count = slices.length;
    const sliceAngle = 360 / count;
    const targetCenterAngle = (targetIndex + 0.5) * sliceAngle;
    const desiredMod = (360 - (targetCenterAngle % 360)) % 360;

    const current = rotationRef.current;
    const currentMod = ((current % 360) + 360) % 360;
    let delta = desiredMod - currentMod;
    if (delta <= 0) delta += 360;

    // 6 full rotations + exact landing delta
    const nextRotation = current + 6 * 360 + delta;
    rotationRef.current = nextRotation;
    lastTargetRef.current = targetName;
    setRotation(nextRotation);

    const timer = window.setTimeout(() => {
      onSpinAnimationEnd?.();
    }, 4300);

    return () => window.clearTimeout(timer);
  }, [isSpinning, targetName, slices, onSpinAnimationEnd]);

  const count = slices.length;
  const sliceAngle = 360 / count;

  return (
    <div className="flex flex-col items-center w-full">
      <div className="relative w-full max-w-[340px] sm:max-w-[430px] aspect-square mx-auto select-none">
        {/* Top pointer */}
        <div
          aria-hidden="true"
          className="absolute left-1/2 -top-2.5 -translate-x-1/2 z-20 drop-shadow-sm"
        >
          <svg width="32" height="36" viewBox="0 0 32 36" fill="none">
            <path
              d="M16 34L3 6C2.2 4.3 3.4 2 5.4 2H26.6C28.6 2 29.8 4.3 29 6L16 34Z"
              fill="#C9A227"
              stroke="#1C1917"
              strokeWidth="2"
            />
          </svg>
        </div>

        <svg
          viewBox="0 0 500 500"
          className="w-full h-full overflow-visible"
          role="img"
          aria-label="Christmas Exchange Spin the Wheel"
        >
          {/* Outer brass bezel */}
          <circle cx="250" cy="250" r="244" fill="#1B4332" stroke="#C9A227" strokeWidth="8" />

          {/* Rim accent bulbs */}
          {Array.from({ length: 24 }).map((_, i) => {
            const pt = polarToCartesian(250, 250, 234, i * 15);
            return (
              <circle
                key={i}
                cx={pt.x}
                cy={pt.y}
                r="3.2"
                fill={i % 2 === 0 ? '#FAF8F5' : '#C9A227'}
              />
            );
          })}

          {/* Rotating wheel disc */}
          <g
            style={{
              transform: `rotate(${rotation}deg)`,
              transformOrigin: '250px 250px',
              transition: isSpinning
                ? 'transform 4.2s cubic-bezier(0.12, 0.86, 0.18, 1)'
                : 'none',
            }}
          >
            {count === 1 ? (
              <g>
                <circle cx="250" cy="250" r="222" fill="#1B4332" stroke="#FAF8F5" strokeWidth="2" />
                <text
                  x="250"
                  y="165"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="16"
                  fontWeight="600"
                >
                  {slices[0].label}
                </text>
              </g>
            ) : (
              slices.map((slice, idx) => {
                const startAngle = idx * sliceAngle;
                const endAngle = (idx + 1) * sliceAngle;
                const midAngle = startAngle + sliceAngle / 2;
                let palette = SLICE_COLORS[idx % SLICE_COLORS.length];
                // Avoid adjacent identical colors on wrap-around
                if (idx === count - 1 && count % SLICE_COLORS.length === 1) {
                  palette = SLICE_COLORS[1];
                }
                const labelRadius = count > 12 ? 152 : 142;
                const fontSize = count > 14 ? 11 : count > 8 ? 13 : 15;
                const maxChars = count > 14 ? 12 : 16;
                const displayText =
                  slice.label.length > maxChars
                    ? `${slice.label.slice(0, maxChars - 1)}…`
                    : slice.label;

                return (
                  <g key={`${slice.label}-${idx}`}>
                    <path
                      d={describeSlice(250, 250, 222, startAngle, endAngle)}
                      fill={palette.fill}
                      stroke="#FAF8F5"
                      strokeWidth="2"
                    />
                    <g transform={`translate(250, 250) rotate(${midAngle - 90})`}>
                      <text
                        x={labelRadius}
                        y="0"
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill={palette.text}
                        fontSize={fontSize}
                        fontWeight="600"
                        fontFamily="Plus Jakarta Sans, sans-serif"
                      >
                        {displayText}
                      </text>
                    </g>
                  </g>
                );
              })
            )}

            {/* Center hub */}
            <circle cx="250" cy="250" r="34" fill="#FAF8F5" stroke="#C9A227" strokeWidth="5" />
            <circle cx="250" cy="250" r="12" fill="#9B2226" />
          </g>
        </svg>
      </div>

      <div className="mt-6 flex flex-col items-center gap-2 w-full max-w-xs">
        <button
          type="button"
          disabled={!canSpin || isSpinning}
          onClick={onSpinClick}
          className={`w-full py-3.5 px-8 rounded-xl text-base font-semibold tracking-wide transition-all min-h-[48px] ${
            canSpin && !isSpinning
              ? 'bg-[#9B2226] text-white hover:bg-[#7D1A1E] active:scale-[0.98] shadow-sm cursor-pointer'
              : 'bg-[#E6DFD5] text-[#57534E] cursor-not-allowed'
          }`}
        >
          {isSpinning ? 'Spinning...' : spinButtonLabel}
        </button>
        {disabledReason && (
          <p className="text-xs text-[#57534E] text-center leading-relaxed">{disabledReason}</p>
        )}
      </div>
    </div>
  );
}
