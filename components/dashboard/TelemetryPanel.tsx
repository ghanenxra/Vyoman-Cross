'use client';

import { useState, useEffect } from 'react';
import type { ObserverLocation, VisiblePass } from '@/lib/types';
import type { LeoSatellite } from '@/lib/leo-constellation';
import {
  getLiveSatelliteState,
  computeObserverTelemetry,
} from '@/lib/globe-utils';
import {
  Activity,
  Radio,
  Sun,
  Moon,
  Copy,
  Check,
  ChevronRight,
} from 'lucide-react';

interface TelemetryPanelProps {
  selectedSat: LeoSatellite | null;
  observerLocation: ObserverLocation;
  nextPass: VisiblePass | null;
  onViewForecast?: () => void;
}

export default function TelemetryPanel({
  selectedSat,
  observerLocation,
  nextPass,
  onViewForecast,
}: TelemetryPanelProps) {
  const [copied, setCopied] = useState(false);
  const [countdown, setCountdown] = useState<string>('--:--:--');

  const [metrics, setMetrics] = useState<{
    lat: number;
    lng: number;
    alt: number;
    velKmS: number;
    periodMin: number;
    inclinationDeg: number;
    azimuthDeg: number;
    elevationDeg: number;
    rangeKm: number;
    compass: string;
    isSunlit: boolean;
  } | null>(null);

  useEffect(() => {
    if (!selectedSat) return;

    const tick = () => {
      const now = new Date();
      const state = getLiveSatelliteState(selectedSat, now);
      const obs = computeObserverTelemetry(selectedSat, observerLocation, now);

      setMetrics({
        lat: state.lat,
        lng: state.lng,
        alt: state.alt,
        velKmS: state.velocityKmS,
        periodMin: state.periodMinutes,
        inclinationDeg: state.inclinationDeg,
        azimuthDeg: obs.azimuthDeg,
        elevationDeg: obs.elevationDeg,
        rangeKm: obs.rangeKm,
        compass: obs.compassHeading,
        isSunlit: obs.isSunlit,
      });

      if (nextPass?.startTime) {
        const passStart = new Date(nextPass.startTime).getTime();
        const diffMs = passStart - now.getTime();
        if (diffMs > 0) {
          const totalSecs = Math.floor(diffMs / 1000);
          const h = Math.floor(totalSecs / 3600);
          const m = Math.floor((totalSecs % 3600) / 60);
          const s = totalSecs % 60;
          setCountdown(
            `T- ${h.toString().padStart(2, '0')}h ${m
              .toString()
              .padStart(2, '0')}m ${s.toString().padStart(2, '0')}s`,
          );
        } else if (diffMs > -nextPass.durationSeconds * 1000) {
          setCountdown('PASS IN PROGRESS');
        } else {
          setCountdown('PASS COMPLETE');
        }
      } else {
        setCountdown(selectedSat.tle ? 'NO PASS IN 24H' : 'SHELL TELEMETRY ONLY');
      }
    };

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [selectedSat, observerLocation, nextPass]);

  const handleCopyDetails = () => {
    if (!selectedSat) return;
    const text = selectedSat.tle
      ? `${selectedSat.name}\n${selectedSat.tle.line1}\n${selectedSat.tle.line2}`
      : `${selectedSat.name} | NORAD #${selectedSat.noradId} | ALT ${selectedSat.altKm.toFixed(1)} km | VEL ${selectedSat.velocityKmS.toFixed(2)} km/s`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const categoryLabel =
    selectedSat?.category === 'station'
      ? 'SPACE STATION'
      : selectedSat?.category === 'telescope'
      ? 'TELESCOPE'
      : selectedSat?.category === 'starlink'
      ? 'STARLINK LEO'
      : 'LOW EARTH ORBIT';

  return (
    <section
      aria-label="Live satellite telemetry"
      className="w-full h-full flex flex-col justify-between bg-vc-surface rounded-xl border border-vc-border p-5 space-y-5 overflow-y-auto"
    >
      {/* Header + Hero Display Title (one thing leads) */}
      <div className="border-b border-vc-border pb-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-vc-surface-alt border border-vc-border text-vc-muted tracking-wider font-medium">
            {categoryLabel}
          </span>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono tabular-nums text-vc-dim">
              NORAD #{selectedSat?.noradId || '-----'}
            </span>
            <button
              type="button"
              onClick={handleCopyDetails}
              title="Copy satellite ephemeris"
              aria-label="Copy satellite ephemeris"
              className="p-1.5 rounded-md text-vc-dim hover:text-vc-text hover:bg-vc-surface-alt focus-visible:outline-2 focus-visible:outline-vc-accent transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-vc-success" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        <h1 className="font-[family-name:var(--font-heading)] text-3xl font-bold text-vc-text tracking-tight leading-tight">
          {selectedSat?.name || 'No Satellite Selected'}
        </h1>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {metrics?.isSunlit ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-vc-warning-soft border border-vc-border text-vc-warning text-xs font-mono font-medium">
              <Sun className="w-3.5 h-3.5" />
              In Sunlight
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-vc-surface-alt border border-vc-border text-vc-muted text-xs font-mono font-medium">
              <Moon className="w-3.5 h-3.5" />
              In Earth Shadow
            </span>
          )}

          {metrics && (
            <span
              className={`text-xs font-mono px-2.5 py-1 rounded-md border ${
                metrics.elevationDeg > 10
                  ? 'bg-vc-success-soft border-vc-border text-vc-success font-semibold'
                  : 'bg-vc-surface-alt border-vc-border text-vc-muted'
              }`}
            >
              {metrics.elevationDeg > 10
                ? 'Overhead'
                : metrics.elevationDeg > 0
                ? 'Low Horizon'
                : 'Below Horizon'}
            </span>
          )}
        </div>
      </div>

      {/* Primary Orbital Metrics (Altitude & Velocity lead) */}
      <div className="space-y-2.5">
        <div className="text-[11px] font-mono tracking-wider text-vc-dim uppercase flex items-center gap-1.5">
          <Activity className="w-3.5 h-3.5 text-vc-accent" />
          <span>Orbital State</span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="bg-vc-bg border border-vc-border p-3 rounded-lg">
            <div className="text-[11px] font-mono text-vc-dim">ALTITUDE</div>
            <div className="text-xl font-mono font-bold tabular-nums text-vc-accent mt-0.5">
              {metrics ? `${Math.round(metrics.alt)} km` : '--'}
            </div>
          </div>

          <div className="bg-vc-bg border border-vc-border p-3 rounded-lg">
            <div className="text-[11px] font-mono text-vc-dim">VELOCITY</div>
            <div className="text-xl font-mono font-bold tabular-nums text-vc-text mt-0.5">
              {metrics ? `${metrics.velKmS.toFixed(2)} km/s` : '--'}
            </div>
          </div>

          <div className="bg-vc-surface border border-vc-border p-2.5 rounded-lg">
            <div className="text-[10px] font-mono text-vc-dim">LATITUDE</div>
            <div className="text-sm font-mono font-semibold tabular-nums text-vc-text mt-0.5">
              {metrics
                ? `${Math.abs(metrics.lat).toFixed(2)}° ${metrics.lat >= 0 ? 'N' : 'S'}`
                : '--'}
            </div>
          </div>

          <div className="bg-vc-surface border border-vc-border p-2.5 rounded-lg">
            <div className="text-[10px] font-mono text-vc-dim">LONGITUDE</div>
            <div className="text-sm font-mono font-semibold tabular-nums text-vc-text mt-0.5">
              {metrics
                ? `${Math.abs(metrics.lng).toFixed(2)}° ${metrics.lng >= 0 ? 'E' : 'W'}`
                : '--'}
            </div>
          </div>

          <div className="bg-vc-surface border border-vc-border p-2.5 rounded-lg">
            <div className="text-[10px] font-mono text-vc-dim">PERIOD</div>
            <div className="text-sm font-mono font-semibold tabular-nums text-vc-text mt-0.5">
              {metrics ? `${metrics.periodMin.toFixed(1)} min` : '--'}
            </div>
          </div>

          <div className="bg-vc-surface border border-vc-border p-2.5 rounded-lg">
            <div className="text-[10px] font-mono text-vc-dim">INCLINATION</div>
            <div className="text-sm font-mono font-semibold tabular-nums text-vc-text mt-0.5">
              {metrics ? `${metrics.inclinationDeg.toFixed(2)}°` : '--'}
            </div>
          </div>
        </div>
      </div>

      {/* Observer Vector */}
      <div className="space-y-2">
        <div className="text-[11px] font-mono tracking-wider text-vc-dim uppercase flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 text-vc-success" />
            <span>Observer Vector</span>
          </span>
          <span className="tabular-nums">
            {observerLocation.latitude.toFixed(1)}°N, {observerLocation.longitude.toFixed(1)}°E
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="bg-vc-surface border border-vc-border p-2.5 rounded-lg text-center">
            <div className="text-[10px] font-mono text-vc-dim">RANGE</div>
            <div className="text-sm font-mono font-bold tabular-nums text-vc-text mt-0.5">
              {metrics ? `${Math.round(metrics.rangeKm).toLocaleString()}` : '--'}
            </div>
            <div className="text-[10px] font-mono text-vc-dim">km</div>
          </div>

          <div className="bg-vc-surface border border-vc-border p-2.5 rounded-lg text-center">
            <div className="text-[10px] font-mono text-vc-dim">ELEVATION</div>
            <div
              className={`text-sm font-mono font-bold tabular-nums mt-0.5 ${
                (metrics?.elevationDeg || 0) > 0 ? 'text-vc-success' : 'text-vc-muted'
              }`}
            >
              {metrics
                ? `${metrics.elevationDeg > 0 ? '+' : ''}${metrics.elevationDeg.toFixed(1)}°`
                : '--'}
            </div>
            <div className="text-[10px] font-mono text-vc-dim">deg</div>
          </div>

          <div className="bg-vc-surface border border-vc-border p-2.5 rounded-lg text-center">
            <div className="text-[10px] font-mono text-vc-dim">AZIMUTH</div>
            <div className="text-sm font-mono font-bold tabular-nums text-vc-text mt-0.5">
              {metrics ? `${metrics.compass} ${Math.round(metrics.azimuthDeg)}°` : '--'}
            </div>
            <div className="text-[10px] font-mono text-vc-dim">bearing</div>
          </div>
        </div>
      </div>

      {/* Next Visible Pass */}
      <div className="bg-vc-bg rounded-lg border border-vc-border p-3.5 space-y-2">
        <div className="flex items-center justify-between text-[11px] font-mono">
          <span className="text-vc-dim uppercase tracking-wider">Next Visible Pass</span>
          {nextPass?.brightnessLabel && (
            <span className="px-2 py-0.5 rounded bg-vc-surface border border-vc-border text-vc-text uppercase">
              {nextPass.brightnessLabel}
            </span>
          )}
        </div>

        <div className="font-mono text-xl font-bold tabular-nums text-vc-text">
          {countdown}
        </div>

        {nextPass ? (
          <div className="flex items-center justify-between text-xs font-mono text-vc-muted pt-1 border-t border-vc-border tabular-nums">
            <span>Max {nextPass.peakElevationDeg}°</span>
            <span>{Math.round(nextPass.durationSeconds / 60)} min</span>
            <span>
              {nextPass.magnitude !== null ? `Mag ${nextPass.magnitude.toFixed(1)}` : 'Bright'}
            </span>
          </div>
        ) : (
          <p className="text-xs text-vc-dim">
            Select a tracked TLE pass from the 24h schedule for optical magnitude forecasts.
          </p>
        )}
      </div>

      {onViewForecast && (
        <button
          type="button"
          onClick={onViewForecast}
          className="w-full py-2.5 px-3 rounded-lg bg-vc-text hover:bg-vc-muted text-vc-surface text-xs font-mono font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-vc-accent"
        >
          <span>View 7-Day Pass Forecast</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      )}
    </section>
  );
}
