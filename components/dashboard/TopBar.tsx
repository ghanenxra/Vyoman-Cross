'use client';

import { useState, useEffect } from 'react';
import type { ObserverLocation } from '@/lib/types';
import SunCalc from 'suncalc';
import {
  Satellite,
  Search,
  MapPin,
  Clock,
  Moon,
} from 'lucide-react';

interface TopBarProps {
  observerLocation: ObserverLocation;
  locationName?: string;
  totalSatellites: number;
  onOpenSearch: () => void;
  onChangeLocation: () => void;
}

export default function TopBar({
  observerLocation,
  locationName = 'Kota, India',
  totalSatellites,
  onOpenSearch,
  onChangeLocation,
}: TopBarProps) {
  const [utcTime, setUtcTime] = useState('');
  const [localTime, setLocalTime] = useState('');
  const [moonData, setMoonData] = useState<{ phaseName: string; illumination: number }>({
    phaseName: 'Waxing Gibbous',
    illumination: 75,
  });

  useEffect(() => {
    const updateClocks = () => {
      const now = new Date();
      setUtcTime(now.toUTCString().slice(17, 25) + ' UTC');
      setLocalTime(
        now.toLocaleTimeString(undefined, {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        }),
      );

      const moon = SunCalc.getMoonIllumination(now);
      const frac = Math.round(moon.fraction * 100);
      let phase = 'New Moon';
      if (moon.phase < 0.125) phase = 'New Moon';
      else if (moon.phase < 0.25) phase = 'Waxing Crescent';
      else if (moon.phase < 0.375) phase = 'First Quarter';
      else if (moon.phase < 0.5) phase = 'Waxing Gibbous';
      else if (moon.phase < 0.625) phase = 'Full Moon';
      else if (moon.phase < 0.75) phase = 'Waning Gibbous';
      else if (moon.phase < 0.875) phase = 'Last Quarter';
      else phase = 'Waning Crescent';
      setMoonData({ phaseName: phase, illumination: frac });
    };

    updateClocks();
    const timer = setInterval(updateClocks, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <header className="w-full bg-vc-surface border-b border-vc-border px-4 py-2.5 flex items-center justify-between gap-3 sticky top-0 z-30">
      {/* Brand */}
      <div className="flex items-center gap-2.5 shrink-0">
        <div className="w-8 h-8 rounded-lg bg-vc-text flex items-center justify-center text-vc-surface">
          <Satellite className="w-4 h-4" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-[family-name:var(--font-heading)] font-bold tracking-tight text-base text-vc-text">
              Vyoman Cross
            </span>
            <span className="hidden sm:inline-flex items-center text-[10px] font-mono px-1.5 py-0.5 rounded bg-vc-surface-alt border border-vc-border text-vc-muted tabular-nums">
              {totalSatellites.toLocaleString()} LEO
            </span>
          </div>
          <div className="text-[10px] font-mono text-vc-dim hidden sm:block">
            Low-Earth Orbit Atlas (&lt; 500 km)
          </div>
        </div>
      </div>

      {/* Search Trigger (Ctrl+K) */}
      <button
        type="button"
        onClick={onOpenSearch}
        className="flex-1 max-w-md mx-2 px-3 py-1.5 rounded-lg bg-vc-bg hover:bg-vc-surface-alt border border-vc-border hover:border-vc-border-strong text-vc-muted hover:text-vc-text transition-colors flex items-center justify-between text-xs font-mono cursor-pointer focus-visible:outline-2 focus-visible:outline-vc-accent"
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="w-3.5 h-3.5 text-vc-accent shrink-0" />
          <span className="truncate">Search 10,000 satellites or paste coords...</span>
        </span>
        <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] bg-vc-surface border border-vc-border rounded text-vc-dim">
          Ctrl K
        </kbd>
      </button>

      {/* Observer Location + Clocks + Moon */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onChangeLocation}
          title="Search coordinates or change observer location"
          className="px-2.5 py-1.5 rounded-lg bg-vc-bg hover:bg-vc-surface-alt border border-vc-border hover:border-vc-border-strong text-vc-text text-xs font-mono flex items-center gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-vc-accent"
        >
          <MapPin className="w-3.5 h-3.5 text-vc-success shrink-0" />
          <div className="text-left hidden sm:block leading-tight">
            <div className="font-semibold text-[11px] truncate max-w-[130px]">{locationName}</div>
            <div className="text-[10px] text-vc-dim tabular-nums">
              {Math.abs(observerLocation.latitude).toFixed(2)}°{observerLocation.latitude >= 0 ? 'N' : 'S'},{' '}
              {Math.abs(observerLocation.longitude).toFixed(2)}°{observerLocation.longitude >= 0 ? 'E' : 'W'}
            </div>
          </div>
          <span className="sm:hidden text-[11px] font-semibold">{locationName.split(',')[0]}</span>
        </button>

        <div className="hidden lg:flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-vc-bg border border-vc-border font-mono text-xs tabular-nums">
          <Clock className="w-3.5 h-3.5 text-vc-dim" />
          <span className="text-vc-text font-semibold">{utcTime}</span>
          <span className="text-vc-border-strong">|</span>
          <span className="text-vc-muted">{localTime}</span>
        </div>

        <div
          title={`${moonData.phaseName} (${moonData.illumination}% illuminated)`}
          className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-vc-bg border border-vc-border text-xs font-mono tabular-nums text-vc-muted"
        >
          <Moon className="w-3.5 h-3.5 text-vc-warning" />
          <span>{moonData.illumination}%</span>
        </div>
      </div>
    </header>
  );
}
