'use client';

import { useState } from 'react';
import type { VisiblePass } from '@/lib/types';
import { Satellite, ArrowUpRight } from 'lucide-react';

interface PassesTableProps {
  passes: VisiblePass[];
  selectedNoradId?: number;
  isLoading?: boolean;
  locationLabel?: string;
  onSelectPass: (pass: VisiblePass) => void;
}

export default function PassesTable({
  passes,
  selectedNoradId,
  isLoading = false,
  locationLabel,
  onSelectPass,
}: PassesTableProps) {
  const [filter, setFilter] = useState<'all' | 'station' | 'starlink' | 'bright'>('all');

  const filteredPasses = passes.filter((p) => {
    if (filter === 'station') return p.category === 'station';
    if (filter === 'starlink') return p.category === 'starlink';
    if (filter === 'bright')
      return (p.magnitude !== null && p.magnitude <= 2.5) || p.peakElevationDeg >= 40;
    return true;
  });

  const formatTime = (isoString: string) =>
    new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });

  const formatDate = (isoString: string) =>
    new Date(isoString).toLocaleDateString([], { month: 'short', day: 'numeric' });

  return (
    <section
      aria-label="Visible passes next 24 hours"
      className="w-full h-full bg-vc-surface rounded-xl border border-vc-border p-4 flex flex-col"
    >
      <div className="flex flex-wrap items-center justify-between pb-3 border-b border-vc-border gap-2">
        <div className="flex items-center gap-2">
          <Satellite className="w-4 h-4 text-vc-accent" />
          <h2 className="text-xs font-bold font-mono uppercase tracking-wider text-vc-text">
            Visible Passes{locationLabel ? ` (${locationLabel.split(',')[0]})` : ''}
          </h2>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-vc-surface-alt border border-vc-border text-vc-muted tabular-nums">
            {isLoading ? '...' : filteredPasses.length}
          </span>
        </div>

        <div className="flex items-center gap-1 text-[11px] font-mono">
          {(['all', 'station', 'starlink', 'bright'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              aria-pressed={filter === tab}
              className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                filter === tab
                  ? 'bg-vc-accent-soft text-vc-accent border border-vc-accent/30 font-semibold'
                  : 'text-vc-muted hover:text-vc-text hover:bg-vc-surface-alt border border-transparent'
              }`}
            >
              {tab === 'all' ? 'All' : tab === 'station' ? 'Stations' : tab === 'bright' ? 'Bright' : 'Starlink'}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto mt-2 max-h-[230px]">
        {isLoading ? (
          <div className="p-6 text-center text-vc-muted font-mono text-xs">
            Computing upcoming visible passes above {locationLabel || 'location'}...
          </div>
        ) : filteredPasses.length === 0 ? (
          <div className="p-6 text-center text-vc-dim font-mono text-xs">
            No visible passes in this category for the next 24 hours.
          </div>
        ) : (
          <table className="w-full text-left border-collapse font-mono text-xs">
            <caption className="sr-only">Upcoming visible satellite passes</caption>
            <thead className="text-[10px] uppercase text-vc-dim border-b border-vc-border sticky top-0 bg-vc-surface">
              <tr>
                <th scope="col" className="py-1.5 pr-2 font-medium">Object</th>
                <th scope="col" className="py-1.5 px-2 font-medium">Window</th>
                <th scope="col" className="py-1.5 px-2 font-medium text-right">Max El</th>
                <th scope="col" className="py-1.5 pl-2 font-medium text-right">Mag</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-vc-border">
              {filteredPasses.map((pass, index) => {
                const isSelected = pass.noradId === selectedNoradId;
                return (
                  <tr
                    key={`${pass.noradId}-${pass.startTime}-${index}`}
                    onClick={() => onSelectPass(pass)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-vc-accent-soft' : 'hover:bg-vc-bg'
                    }`}
                  >
                    <td className="py-2 pr-2">
                      <div className="font-semibold text-vc-text flex items-center gap-1.5">
                        <span className="truncate max-w-[130px]">{pass.objectName}</span>
                        {pass.isTrain && (
                          <span className="text-[9px] px-1 rounded bg-vc-surface-alt border border-vc-border text-vc-muted">
                            TRAIN
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-vc-dim">
                        {pass.compassDirection}
                      </div>
                    </td>
                    <td className="py-2 px-2 text-vc-muted tabular-nums">
                      <div>{formatTime(pass.startTime)}</div>
                      <div className="text-[10px] text-vc-dim">{formatDate(pass.startTime)}</div>
                    </td>
                    <td className="py-2 px-2 text-right font-semibold text-vc-accent tabular-nums">
                      {pass.peakElevationDeg}°
                    </td>
                    <td className="py-2 pl-2 text-right text-vc-muted tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        {pass.magnitude !== null ? pass.magnitude.toFixed(1) : 'Bright'}
                        <ArrowUpRight className="w-3 h-3 text-vc-dim" />
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
