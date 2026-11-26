'use client';

import { useState, useEffect, useMemo } from 'react';
import type { ObserverLocation } from '@/lib/types';
import { resolveLocationQuery, PRESET_CITIES } from '@/lib/coord-parser';
import { MapPin, Navigation, X, Check, Search, Globe, ChevronDown, ChevronUp } from 'lucide-react';

interface LocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentLocation: ObserverLocation;
  currentName: string;
  onSaveLocation: (loc: ObserverLocation, name: string) => void;
}

export default function LocationModal({
  isOpen,
  onClose,
  currentLocation,
  currentName,
  onSaveLocation,
}: LocationModalProps) {
  const [searchInput, setSearchInput] = useState('');
  const [showManual, setShowManual] = useState(false);
  const [customName, setCustomName] = useState(currentName);
  const [lat, setLat] = useState(currentLocation.latitude.toString());
  const [lng, setLng] = useState(currentLocation.longitude.toString());
  const [error, setError] = useState<string | null>(null);
  const [detecting, setDetecting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSearchInput('');
      setError(null);
      setCustomName(currentName);
      setLat(currentLocation.latitude.toString());
      setLng(currentLocation.longitude.toString());
    }
  }, [isOpen, currentLocation, currentName]);

  const resolved = useMemo(() => {
    if (!searchInput.trim()) return null;
    return resolveLocationQuery(searchInput);
  }, [searchInput]);

  if (!isOpen) return null;

  const handleApplySearch = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!resolved) {
      setError('Could not parse coordinates or city. Try "28.6139, 77.2090" or "Kota".');
      return;
    }
    onSaveLocation(resolved.location, resolved.name);
    onClose();
  };

  const handleUseGPS = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    setDetecting(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const latitude = Number(pos.coords.latitude.toFixed(4));
        const longitude = Number(pos.coords.longitude.toFixed(4));
        onSaveLocation({ latitude, longitude }, `GPS (${latitude}°, ${longitude}°)`);
        setDetecting(false);
        onClose();
      },
      (err) => {
        setError(err.message || 'Could not detect location.');
        setDetecting(false);
      },
      { timeout: 10000 },
    );
  };

  const handleManualSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsedLat = parseFloat(lat);
    const parsedLng = parseFloat(lng);

    if (isNaN(parsedLat) || isNaN(parsedLng)) {
      setError('Enter valid numeric latitude and longitude.');
      return;
    }
    if (parsedLat < -90 || parsedLat > 90 || parsedLng < -180 || parsedLng > 180) {
      setError('Latitude must be -90..90 and Longitude -180..180.');
      return;
    }

    const name =
      customName.trim() ||
      `${Math.abs(parsedLat).toFixed(2)}°${parsedLat >= 0 ? 'N' : 'S'}, ${Math.abs(parsedLng).toFixed(2)}°${parsedLng >= 0 ? 'E' : 'W'}`;
    onSaveLocation({ latitude: parsedLat, longitude: parsedLng }, name);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Observer location settings"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-vc-text/40 backdrop-blur-xs"
    >
      <div
        className="w-full max-w-lg bg-vc-surface border border-vc-border rounded-xl p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-vc-border">
          <div className="flex items-center gap-2.5">
            <MapPin className="w-5 h-5 text-vc-success" />
            <div>
              <h2 className="text-base font-bold text-vc-text font-[family-name:var(--font-heading)]">
                Observer Location
              </h2>
              <p className="text-xs font-mono text-vc-dim tabular-nums">
                Active: {currentLocation.latitude.toFixed(2)}°N, {currentLocation.longitude.toFixed(2)}°E ({currentName})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close location modal"
            className="p-1.5 rounded-md text-vc-dim hover:text-vc-text hover:bg-vc-surface-alt cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleApplySearch} className="space-y-2">
          <label className="block text-[11px] font-mono uppercase tracking-wider text-vc-muted font-semibold">
            Search or Paste Coordinates
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-vc-dim absolute left-3 top-3" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="25.18, 75.83 or 28°38'N 77°13'E or Kota"
              className="w-full pl-9 pr-20 py-2.5 rounded-lg bg-vc-bg border border-vc-border text-vc-text font-mono text-xs placeholder:text-vc-dim focus:outline-none focus:border-vc-accent"
            />
            <button
              type="submit"
              disabled={!resolved}
              className="absolute right-1.5 top-1.5 px-3 py-1 rounded-md bg-vc-accent hover:bg-vc-text disabled:opacity-40 text-vc-surface font-mono font-semibold text-xs transition-colors cursor-pointer"
            >
              Locate
            </button>
          </div>

          {resolved && (
            <div className="p-2.5 rounded-lg bg-vc-success-soft border border-vc-border text-vc-success text-xs font-mono flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5" />
                <span>
                  {resolved.name} ({resolved.location.latitude.toFixed(4)}°, {resolved.location.longitude.toFixed(4)}°)
                </span>
              </span>
              <button type="submit" className="font-bold underline cursor-pointer">
                Apply
              </button>
            </div>
          )}
        </form>

        <button
          type="button"
          onClick={handleUseGPS}
          disabled={detecting}
          className="w-full py-2.5 px-4 rounded-lg bg-vc-bg hover:bg-vc-surface-alt border border-vc-border text-vc-text font-mono text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
        >
          <Navigation className="w-3.5 h-3.5 text-vc-success" />
          <span>{detecting ? 'Detecting Coordinates...' : 'Use Browser GPS Location'}</span>
        </button>

        <div className="space-y-1.5">
          <div className="text-[11px] font-mono uppercase tracking-wider text-vc-dim flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5" />
            <span>Quick Presets</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono text-xs">
            {PRESET_CITIES.slice(0, 8).map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => {
                  onSaveLocation({ latitude: preset.lat, longitude: preset.lng }, `${preset.name}, ${preset.country}`);
                  onClose();
                }}
                className="p-2 rounded-lg bg-vc-bg hover:bg-vc-accent-soft border border-vc-border text-left transition-colors cursor-pointer"
              >
                <div className="font-semibold text-vc-text truncate">{preset.name}</div>
                <div className="text-[10px] text-vc-dim tabular-nums">
                  {preset.lat.toFixed(1)}°, {preset.lng.toFixed(1)}°
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="border-t border-vc-border pt-3">
          <button
            type="button"
            onClick={() => setShowManual(!showManual)}
            className="w-full flex items-center justify-between text-xs font-mono text-vc-muted hover:text-vc-text cursor-pointer"
          >
            <span>Enter Latitude & Longitude separately</span>
            {showManual ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showManual && (
            <form onSubmit={handleManualSave} className="mt-3 space-y-3 font-mono text-xs">
              <div>
                <label className="block text-vc-muted mb-1">Location Label</label>
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-vc-bg border border-vc-border text-vc-text focus:outline-none focus:border-vc-accent"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-vc-muted mb-1">Latitude</label>
                  <input
                    type="number"
                    step="any"
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-vc-bg border border-vc-border text-vc-text focus:outline-none focus:border-vc-accent"
                  />
                </div>
                <div>
                  <label className="block text-vc-muted mb-1">Longitude</label>
                  <input
                    type="number"
                    step="any"
                    value={lng}
                    onChange={(e) => setLng(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-vc-bg border border-vc-border text-vc-text focus:outline-none focus:border-vc-accent"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2 rounded-lg bg-vc-text hover:bg-vc-muted text-vc-surface font-semibold cursor-pointer"
              >
                Save Coordinates
              </button>
            </form>
          )}
        </div>

        {error && (
          <div className="p-2.5 rounded-lg bg-vc-error-soft border border-vc-border text-vc-error text-xs font-mono">
            {error}
          </div>
        )}
      </div>
    </div>
  );
}
