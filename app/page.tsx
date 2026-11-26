'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import type { ObserverLocation, VisiblePass, ForecastResponse } from '@/lib/types';
import { getLeoConstellation, type LeoSatellite } from '@/lib/leo-constellation';
import TopBar from '@/components/dashboard/TopBar';
import Sidebar from '@/components/dashboard/Sidebar';
import Globe3D from '@/components/dashboard/Globe3D';
import TelemetryPanel from '@/components/dashboard/TelemetryPanel';
import PassesTable from '@/components/dashboard/PassesTable';
import PassTimeline from '@/components/dashboard/PassTimeline';
import SkyRadar from '@/components/dashboard/SkyRadar';
import SearchModal from '@/components/dashboard/SearchModal';
import LocationModal from '@/components/dashboard/LocationModal';
import ForecastList from '@/components/ForecastList';

const DEFAULT_LOCATION: ObserverLocation = {
  latitude: 25.18,
  longitude: 75.83,
  elevationMeters: 271,
};

export default function Home() {
  const [observerLocation, setObserverLocation] = useState<ObserverLocation>(DEFAULT_LOCATION);
  const [locationName, setLocationName] = useState('Kota, India');

  // 10,000 active LEO satellites (<500km: ~9,000 Starlink + ~1,000 other LEO including ISS & Tiangong)
  const allSatellites = useMemo(() => getLeoConstellation(), []);

  const [selectedSat, setSelectedSat] = useState<LeoSatellite>(
    () => allSatellites.find((s) => s.noradId === 25544) || allSatellites[0],
  );
  const [passes, setPasses] = useState<VisiblePass[]>([]);
  const [loadingPasses, setLoadingPasses] = useState(false);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'tracking' | 'forecast' | 'skyview' | 'settings'>('dashboard');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);

  // Global Ctrl+K shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const fetchPasses = useCallback(async (loc: ObserverLocation) => {
    setLoadingPasses(true);
    try {
      const res = await fetch(
        `/api/passes/forecast?lat=${loc.latitude}&lng=${loc.longitude}&days=3`,
      );
      if (!res.ok) return;
      const data: ForecastResponse = await res.json();
      const nextPasses = data.passes || [];
      setPasses(nextPasses);

      // Focus the next upcoming visible satellite pass over the new coordinates
      if (nextPasses.length > 0) {
        const sat = allSatellites.find((s) => s.noradId === nextPasses[0].noradId);
        if (sat) setSelectedSat(sat);
      }
    } catch {
      // Fail quietly; 3D globe and live telemetry remain interactive offline
    } finally {
      setLoadingPasses(false);
    }
  }, [allSatellites]);

  useEffect(() => {
    fetchPasses(observerLocation);
  }, [observerLocation, fetchPasses]);

  const nextPassForSelectedSat = useMemo(() => {
    if (!selectedSat || passes.length === 0) return null;
    const nowMs = Date.now();
    return (
      passes.find(
        (p) => p.noradId === selectedSat.noradId && new Date(p.endTime).getTime() > nowMs,
      ) || null
    );
  }, [selectedSat, passes]);

  const handleSelectPass = useCallback(
    (pass: VisiblePass) => {
      const sat = allSatellites.find((s) => s.noradId === pass.noradId);
      if (sat) setSelectedSat(sat);
    },
    [allSatellites],
  );

  return (
    <div className="min-h-screen bg-vc-bg text-vc-text flex flex-col antialiased">
      <TopBar
        observerLocation={observerLocation}
        locationName={locationName}
        totalSatellites={allSatellites.length}
        onOpenSearch={() => setIsSearchOpen(true)}
        onChangeLocation={() => setIsLocationModalOpen(true)}
        onQuickLocationSet={(loc, name) => {
          setObserverLocation(loc);
          setLocationName(name);
        }}
      />

      <div className="flex-1 flex">
        <Sidebar activeTab={activeTab} onTabChange={setActiveTab} />

        <main className="flex-1 min-w-0 p-3 sm:p-4 lg:p-5 space-y-4">
          {activeTab === 'dashboard' && (
            <>
              {/* Band 1: Asymmetric Hero (8-col 3D Cartographic Atlas + 4-col Telemetry Sheet) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                <div className="lg:col-span-8 h-[420px] sm:h-[500px] lg:h-[620px] min-w-0">
                  <Globe3D
                    selectedSat={selectedSat}
                    allSatellites={allSatellites}
                    observerLocation={observerLocation}
                    onSelectSatellite={setSelectedSat}
                  />
                </div>
                <div className="lg:col-span-4 min-w-0">
                  <TelemetryPanel
                    selectedSat={selectedSat}
                    observerLocation={observerLocation}
                    nextPass={nextPassForSelectedSat}
                    onViewForecast={() => setActiveTab('forecast')}
                  />
                </div>
              </div>

              {/* Band 2: Asymmetric Secondary Instruments (Table 5 + Timeline 4 + Radar 3) */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 items-stretch">
                <div className="lg:col-span-5 min-h-[280px] min-w-0">
                  <PassesTable
                    passes={passes}
                    selectedNoradId={selectedSat?.noradId}
                    isLoading={loadingPasses}
                    locationLabel={locationName}
                    onSelectPass={handleSelectPass}
                  />
                </div>
                <div className="lg:col-span-4 min-h-[280px] min-w-0">
                  <PassTimeline
                    passes={passes}
                    selectedNoradId={selectedSat?.noradId}
                    onSelectPass={handleSelectPass}
                  />
                </div>
                <div className="md:col-span-2 lg:col-span-3 min-h-[280px] min-w-0">
                  <SkyRadar
                    pass={nextPassForSelectedSat}
                    selectedSat={selectedSat}
                    observerLocation={observerLocation}
                  />
                </div>
              </div>
            </>
          )}

          {activeTab === 'tracking' && (
            <div className="h-[calc(100vh-110px)] grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-9 h-full">
                <Globe3D
                  selectedSat={selectedSat}
                  allSatellites={allSatellites}
                  observerLocation={observerLocation}
                  onSelectSatellite={setSelectedSat}
                />
              </div>
              <div className="lg:col-span-3 h-full">
                <TelemetryPanel
                  selectedSat={selectedSat}
                  observerLocation={observerLocation}
                  nextPass={nextPassForSelectedSat}
                />
              </div>
            </div>
          )}

          {activeTab === 'forecast' && (
            <div className="max-w-4xl mx-auto space-y-4 py-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold font-[family-name:var(--font-heading)] text-vc-text">
                    7-Day Visible Pass Forecast
                  </h2>
                  <p className="text-xs font-mono text-vc-dim tabular-nums">
                    {locationName} ({observerLocation.latitude.toFixed(2)}°N, {observerLocation.longitude.toFixed(2)}°E)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('dashboard')}
                  className="px-3 py-1.5 rounded-lg bg-vc-surface border border-vc-border hover:bg-vc-surface-alt text-xs font-mono text-vc-text cursor-pointer"
                >
                  Back to Atlas
                </button>
              </div>
              <ForecastList data={{ passes }} />
            </div>
          )}

          {activeTab === 'skyview' && (
            <div className="max-w-lg mx-auto py-6 space-y-4">
              <div className="text-center space-y-1">
                <h2 className="text-2xl font-bold font-[family-name:var(--font-heading)] text-vc-text">
                  Polar Sky Radar
                </h2>
                <p className="text-xs font-mono text-vc-dim">
                  Azimuth and elevation tracking for {selectedSat?.name}
                </p>
              </div>
              <div className="h-[400px]">
                <SkyRadar
                  pass={nextPassForSelectedSat}
                  selectedSat={selectedSat}
                  observerLocation={observerLocation}
                />
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="max-w-xl mx-auto py-8">
              <div className="bg-vc-surface border border-vc-border rounded-xl p-6 space-y-4">
                <h2 className="text-lg font-bold font-[family-name:var(--font-heading)] text-vc-text">
                  Orbital Parameters
                </h2>
                <div className="space-y-2.5 text-xs font-mono text-vc-muted tabular-nums">
                  <div className="flex items-center justify-between p-3 rounded-lg bg-vc-bg border border-vc-border">
                    <span>Active LEO Constellation</span>
                    <span className="font-bold text-vc-text">10,000 Satellites (&lt; 500 km)</span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-vc-bg border border-vc-border">
                    <span>Starlink Shells (330-490 km)</span>
                    <span className="font-bold text-vc-accent">9,000 Active</span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-vc-bg border border-vc-border">
                    <span>Other LEO (ISS / Tiangong 380-410 km)</span>
                    <span className="font-bold text-vc-warning">1,000 Active</span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-vc-bg border border-vc-border">
                    <span>Mean Orbital Speed</span>
                    <span className="font-bold text-vc-text">~7.6 km/s</span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-vc-bg border border-vc-border">
                    <span>Elevation Cutoff / Twilight</span>
                    <span className="font-bold text-vc-text">10° / -6° Sun</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          <footer className="pt-2 pb-4 border-t border-vc-border flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-vc-dim">
            <span>Vyoman Cross · 10,000 LEO Shell Atlas (330-495 km, ~7.6 km/s)</span>
            <span>Click any satellite on the globe or press Ctrl+K to search</span>
          </footer>
        </main>
      </div>

      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelectSatellite={(sat) => setSelectedSat(sat)}
        satellites={allSatellites}
      />

      <LocationModal
        isOpen={isLocationModalOpen}
        onClose={() => setIsLocationModalOpen(false)}
        currentLocation={observerLocation}
        currentName={locationName}
        onSaveLocation={(loc, name) => {
          setObserverLocation(loc);
          setLocationName(name);
        }}
      />
    </div>
  );
}
