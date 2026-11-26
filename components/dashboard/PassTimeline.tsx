'use client';

import type { VisiblePass } from '@/lib/types';
import { Calendar } from 'lucide-react';

interface PassTimelineProps {
  passes: VisiblePass[];
  selectedNoradId?: number;
  onSelectPass: (pass: VisiblePass) => void;
}

export default function PassTimeline({
  passes,
  selectedNoradId,
  onSelectPass,
}: PassTimelineProps) {
  const upcomingPasses = [...passes]
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())
    .slice(0, 6);

  const formatHour = (iso: string) =>
    new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });

  const getBarTone = (el: number) => {
    if (el >= 60) return 'bg-vc-success';
    if (el >= 35) return 'bg-vc-accent';
    return 'bg-vc-dim';
  };

  return (
    <section
      aria-label="Pass elevation timeline"
      className="w-full h-full bg-vc-surface rounded-xl border border-vc-border p-4 flex flex-col"
    >
      <div className="flex items-center justify-between pb-3 border-b border-vc-border">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-vc-accent" />
          <h2 className="text-xs font-bold font-mono uppercase tracking-wider text-vc-text">
            Elevation Timeline
          </h2>
        </div>
        <span className="text-[11px] font-mono text-vc-dim">0°-90°</span>
      </div>

      <div className="flex-1 overflow-y-auto space-y-2 mt-2.5 max-h-[230px] pr-1">
        {upcomingPasses.length === 0 ? (
          <div className="p-6 text-center text-vc-dim font-mono text-xs">
            No upcoming passes detected.
          </div>
        ) : (
          upcomingPasses.map((pass, idx) => {
            const isSelected = pass.noradId === selectedNoradId;
            const percentage = Math.min(100, Math.max(12, (pass.peakElevationDeg / 90) * 100));

            return (
              <button
                key={`timeline-${pass.noradId}-${idx}`}
                type="button"
                onClick={() => onSelectPass(pass)}
                className={`w-full text-left p-2 rounded-lg border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-vc-accent-soft border-vc-accent/30'
                    : 'bg-vc-bg border-vc-border hover:bg-vc-surface-alt'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-mono mb-1.5">
                  <span className="font-semibold text-vc-text truncate max-w-[140px]">
                    {pass.objectName}
                  </span>
                  <div className="flex items-center gap-2 text-[11px] tabular-nums">
                    <span className="text-vc-dim">{formatHour(pass.startTime)}</span>
                    <span className="font-bold text-vc-text">{pass.peakElevationDeg}°</span>
                  </div>
                </div>

                <div className="w-full h-1.5 bg-vc-surface-alt rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${getBarTone(pass.peakElevationDeg)}`}
                    style={{ width: `${percentage}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-[10px] font-mono text-vc-dim mt-1 tabular-nums">
                  <span>{pass.compassDirection}</span>
                  <span>{Math.round(pass.durationSeconds / 60)} min</span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}
