'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import type { ObserverLocation } from '@/lib/types';
import type { LeoSatellite } from '@/lib/leo-constellation';
import { resolveLocationQuery } from '@/lib/coord-parser';
import { Search, X, Satellite, MapPin } from 'lucide-react';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectSatellite: (sat: LeoSatellite) => void;
  onSetLocation?: (loc: ObserverLocation, name: string) => void;
  satellites: LeoSatellite[];
}

export default function SearchModal({
  isOpen,
  onClose,
  onSelectSatellite,
  onSetLocation,
  satellites,
}: SearchModalProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setSearch('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const locationMatch = useMemo(() => resolveLocationQuery(search), [search]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    const out: LeoSatellite[] = [];
    for (let i = 0; i < satellites.length; i++) {
      const sat = satellites[i];
      if (selectedCategory !== 'all' && sat.category !== selectedCategory) continue;
      if (
        !query ||
        sat.name.toLowerCase().includes(query) ||
        sat.noradId.toString().includes(query)
      ) {
        out.push(sat);
        if (out.length >= 50) break;
      }
    }
    return out;
  }, [satellites, search, selectedCategory]);

  if (!isOpen) return null;

  const handleSelect = (sat: LeoSatellite) => {
    onSelectSatellite(sat);
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, filtered.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        prev - 1 < 0 ? Math.max(0, filtered.length - 1) : prev - 1,
      );
    } else if (e.key === 'Enter' && filtered[selectedIndex]) {
      e.preventDefault();
      handleSelect(filtered[selectedIndex]);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search satellites or coordinates"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4 bg-vc-text/40 backdrop-blur-xs"
    >
      <div
        className="w-full max-w-2xl bg-vc-surface border border-vc-border rounded-xl overflow-hidden flex flex-col max-h-[75vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-3.5 border-b border-vc-border flex items-center gap-3 bg-vc-bg">
          <Search className="w-4 h-4 text-vc-accent shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search 10,000 satellites, NORAD ID, or paste coords (25.18, 75.83)..."
            className="w-full bg-transparent text-vc-text font-mono text-sm placeholder:text-vc-dim focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1 rounded-md text-vc-dim hover:text-vc-text hover:bg-vc-surface-alt cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {locationMatch && (
          <button
            type="button"
            onClick={() => {
              onSetLocation?.(locationMatch.location, locationMatch.name);
              onClose();
            }}
            className="m-2 p-3 rounded-lg bg-vc-success-soft hover:bg-vc-surface-alt border border-vc-border cursor-pointer flex items-center justify-between text-left transition-colors"
          >
            <div className="flex items-center gap-3">
              <MapPin className="w-4 h-4 text-vc-success shrink-0" />
              <div>
                <div className="text-xs font-semibold text-vc-text font-mono">
                  Set Observer: {locationMatch.name}
                </div>
                <div className="text-[11px] font-mono text-vc-muted tabular-nums">
                  {locationMatch.location.latitude.toFixed(4)}°,{' '}
                  {locationMatch.location.longitude.toFixed(4)}°
                </div>
              </div>
            </div>
            <span className="text-xs font-mono font-semibold text-vc-success">Apply</span>
          </button>
        )}

        <div className="flex items-center gap-1.5 px-3.5 py-2 border-b border-vc-border bg-vc-surface-alt text-xs font-mono overflow-x-auto">
          {[
            { id: 'all', label: 'All (10,000)' },
            { id: 'station', label: 'Stations' },
            { id: 'starlink', label: 'Starlink (9,000)' },
            { id: 'other', label: 'Other LEO' },
            { id: 'telescope', label: 'Telescopes' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setSelectedCategory(tab.id);
                setSelectedIndex(0);
              }}
              aria-pressed={selectedCategory === tab.id}
              className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                selectedCategory === tab.id
                  ? 'bg-vc-accent-soft text-vc-accent border border-vc-accent/30 font-semibold'
                  : 'text-vc-muted hover:text-vc-text hover:bg-vc-surface'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="overflow-y-auto p-1.5 divide-y divide-vc-border">
          {filtered.length === 0 && !locationMatch ? (
            <div className="p-8 text-center text-vc-dim font-mono text-xs">
              No satellites found matching &ldquo;{search}&rdquo;.
            </div>
          ) : (
            filtered.map((sat, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={sat.noradId}
                  type="button"
                  onClick={() => handleSelect(sat)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`w-full text-left p-2.5 rounded-lg flex items-center justify-between cursor-pointer transition-colors ${
                    isSelected ? 'bg-vc-accent-soft' : 'hover:bg-vc-bg'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Satellite className="w-4 h-4 text-vc-accent shrink-0" />
                    <div>
                      <div className="text-sm font-semibold text-vc-text font-mono">
                        {sat.name}
                      </div>
                      <div className="text-[11px] font-mono text-vc-dim tabular-nums">
                        NORAD #{sat.noradId} · Alt {Math.round(sat.altKm)} km · {sat.velocityKmS.toFixed(2)} km/s
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-mono text-vc-accent font-medium">
                    Track
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="px-3.5 py-2 bg-vc-bg border-t border-vc-border flex items-center justify-between text-[11px] font-mono text-vc-dim">
          <span>Arrows to navigate, Enter to select</span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
}
