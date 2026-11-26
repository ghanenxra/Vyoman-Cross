'use client';

import { useMemo } from 'react';
import type { VisiblePass, ObserverLocation } from '@/lib/types';
import type { LeoSatellite } from '@/lib/leo-constellation';
import { computeObserverTelemetry } from '@/lib/globe-utils';
import { Compass } from 'lucide-react';

interface SkyRadarProps {
  pass: VisiblePass | null;
  selectedSat: LeoSatellite | null;
  observerLocation: ObserverLocation;
}

export default function SkyRadar({
  pass,
  selectedSat,
  observerLocation,
}: SkyRadarProps) {
  const cx = 120;
  const cy = 120;
  const radius = 92;

  const polarToXY = (azimuthDeg: number, elevationDeg: number): [number, number] => {
    const clampedEl = Math.max(0, Math.min(90, elevationDeg));
    const r = radius * ((90 - clampedEl) / 90);
    const rad = ((azimuthDeg - 90) * Math.PI) / 180;
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
  };

  const trajectoryPath = useMemo(() => {
    if (!pass) return '';
    const startPt = polarToXY(pass.startAzimuthDeg, 10);
    const peakPt = polarToXY(pass.peakAzimuthDeg, pass.peakElevationDeg);
    const endPt = polarToXY(pass.endAzimuthDeg, 10);
    return `M ${startPt[0]} ${startPt[1]} Q ${peakPt[0]} ${peakPt[1]} ${endPt[0]} ${endPt[1]}`;
  }, [pass]);

  const liveTelemetry = useMemo(() => {
    if (!selectedSat) return null;
    return computeObserverTelemetry(selectedSat, observerLocation, new Date());
  }, [selectedSat, observerLocation]);

  const livePt = useMemo(() => {
    if (!liveTelemetry || liveTelemetry.elevationDeg < 0) return null;
    return polarToXY(liveTelemetry.azimuthDeg, liveTelemetry.elevationDeg);
  }, [liveTelemetry]);

  const ariaSummary = pass
    ? `Polar sky plot for ${pass.objectName}, peak ${pass.peakElevationDeg} degrees ${pass.compassDirection}`
    : 'Polar sky horizon plot centered at zenith';

  return (
    <section
      aria-label="Polar sky radar"
      className="w-full h-full bg-vc-surface rounded-xl border border-vc-border p-4 flex flex-col"
    >
      <div className="flex items-center justify-between pb-3 border-b border-vc-border">
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4 text-vc-accent" />
          <h2 className="text-xs font-bold font-mono uppercase tracking-wider text-vc-text">
            Sky Radar
          </h2>
        </div>
        <span className="text-[11px] font-mono text-vc-dim truncate max-w-[110px]">
          {pass ? pass.objectName : 'Zenith'}
        </span>
      </div>

      <div className="flex-1 flex items-center justify-center p-2">
        <svg
          viewBox="0 0 240 240"
          role="img"
          aria-label={ariaSummary}
          className="w-full max-w-[200px] aspect-square overflow-visible"
        >
          <circle cx={cx} cy={cy} r={radius} fill="#f7f5f0" stroke="#c7c0b3" strokeWidth="1.5" />
          <circle
            cx={cx}
            cy={cy}
            r={radius * (60 / 90)}
            fill="none"
            stroke="#ddd8ce"
            strokeDasharray="3 3"
          />
          <circle
            cx={cx}
            cy={cy}
            r={radius * (30 / 90)}
            fill="none"
            stroke="#ddd8ce"
            strokeDasharray="3 3"
          />
          <line x1={cx - radius} y1={cy} x2={cx + radius} y2={cy} stroke="#ddd8ce" strokeWidth="1" />
          <line x1={cx} y1={cy - radius} x2={cx} y2={cy + radius} stroke="#ddd8ce" strokeWidth="1" />

          <text x={cx} y={cy - radius - 6} textAnchor="middle" fill="#1d4ed8" fontSize="10" fontFamily="monospace" fontWeight="bold">
            N
          </text>
          <text x={cx + radius + 8} y={cy + 3} textAnchor="middle" fill="#4b5563" fontSize="9" fontFamily="monospace">
            E
          </text>
          <text x={cx} y={cy + radius + 12} textAnchor="middle" fill="#4b5563" fontSize="9" fontFamily="monospace">
            S
          </text>
          <text x={cx - radius - 8} y={cy + 3} textAnchor="middle" fill="#4b5563" fontSize="9" fontFamily="monospace">
            W
          </text>

          <text x={cx + 3} y={cy - radius * (30 / 90) + 3} fill="#6b7280" fontSize="7" fontFamily="monospace">
            60°
          </text>
          <text x={cx + 3} y={cy - radius * (60 / 90) + 3} fill="#6b7280" fontSize="7" fontFamily="monospace">
            30°
          </text>

          {trajectoryPath && (
            <>
              <path
                d={trajectoryPath}
                fill="none"
                stroke="#1d4ed8"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              {pass &&
                (() => {
                  const peak = polarToXY(pass.peakAzimuthDeg, pass.peakElevationDeg);
                  return <circle cx={peak[0]} cy={peak[1]} r="4" fill="#15803d" />;
                })()}
            </>
          )}

          {livePt && (
            <g>
              <circle cx={livePt[0]} cy={livePt[1]} r="4.5" fill="#b91c1c" />
              <text x={livePt[0] + 7} y={livePt[1] + 3} fill="#b91c1c" fontSize="8" fontFamily="monospace" fontWeight="bold">
                LIVE
              </text>
            </g>
          )}
        </svg>
      </div>

      <div className="flex items-center justify-between text-[11px] font-mono text-vc-dim border-t border-vc-border pt-2 tabular-nums">
        <span>0° Horizon</span>
        <span className="text-vc-text font-medium">
          {liveTelemetry && liveTelemetry.elevationDeg > 0
            ? `+${liveTelemetry.elevationDeg.toFixed(1)}° El`
            : 'Below Horizon'}
        </span>
      </div>
    </section>
  );
}
