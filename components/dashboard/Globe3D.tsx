'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { ObserverLocation } from '@/lib/types';
import {
  type LeoSatellite,
  getSatGeodeticAtTime,
} from '@/lib/leo-constellation';
import {
  GLOBE_RADIUS,
  latLngAltToVector3,
  writeLatLngAltToBuffer,
  computeOrbitPath3D,
  computeGroundTrack3D,
  getLiveSatelliteState,
  getSunVector3,
  createProceduralEarthCanvas,
  createWorldBorders3D,
} from '@/lib/globe-utils';
import {
  RotateCcw,
  Eye,
  Plus,
  Minus,
  Layers,
  Crosshair,
  Satellite as SatIcon,
} from 'lucide-react';

interface Globe3DProps {
  selectedSat: LeoSatellite | null;
  allSatellites: LeoSatellite[];
  observerLocation: ObserverLocation;
  onSelectSatellite?: (sat: LeoSatellite) => void;
}

export default function Globe3D({
  selectedSat,
  allSatellites,
  observerLocation,
  onSelectSatellite,
}: Globe3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);

  const orbitLineRef = useRef<THREE.Line | null>(null);
  const groundTrackLineRef = useRef<THREE.Line | null>(null);
  const satMeshRef = useRef<THREE.Group | null>(null);
  const userPinRef = useRef<THREE.Group | null>(null);
  const losLineRef = useRef<THREE.Line | null>(null);
  const bordersLineRef = useRef<THREE.LineSegments | null>(null);
  const starlinkPointsRef = useRef<THREE.Points | null>(null);
  const otherPointsRef = useRef<THREE.Points | null>(null);

  // Layer & simulation states
  const [showOrbit, setShowOrbit] = useState(true);
  const [showGroundTrack, setShowGroundTrack] = useState(true);
  const [showBorders, setShowBorders] = useState(true);
  const [showSwarm, setShowSwarm] = useState(true);
  const [timeScale, setTimeScale] = useState<1 | 15>(1);
  const [isFollowingSat, setIsFollowingSat] = useState(false);

  const timeScaleRef = useRef(timeScale);
  timeScaleRef.current = timeScale;
  const isFollowingRef = useRef(isFollowingSat);
  isFollowingRef.current = isFollowingSat;
  const selectedSatRef = useRef(selectedSat);
  selectedSatRef.current = selectedSat;
  const onSelectRef = useRef(onSelectSatellite);
  onSelectRef.current = onSelectSatellite;

  const [liveInfo, setLiveInfo] = useState<{
    alt: number;
    vel: number;
    lat: number;
    lng: number;
  } | null>(null);

  // Partition 10,000 satellites once into Starlink (~9,000) & Other LEO (~1,000)
  const starlinkSatsRef = useRef<LeoSatellite[]>([]);
  const otherSatsRef = useRef<LeoSatellite[]>([]);
  useEffect(() => {
    starlinkSatsRef.current = allSatellites.filter((s) => s.category === 'starlink');
    otherSatsRef.current = allSatellites.filter((s) => s.category !== 'starlink');
  }, [allSatellites]);

  // Initialize Three.js Light Cartographic Scene
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth;
    const height = container.clientHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xeae6dd);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.set(0, 3.3, 6.4);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    rendererRef.current = renderer;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 2.75;
    controls.maxDistance = 14;
    controls.rotateSpeed = 0.7;
    controlsRef.current = controls;

    // Soft daylight museum lighting (no harsh dark shadow side)
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 1.35);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfffbeb, 0.9);
    sunLight.position.copy(getSunVector3(new Date()).multiplyScalar(15));
    scene.add(sunLight);

    // 1. Cartographic Earth Sphere
    const earthCanvas = createProceduralEarthCanvas();
    const earthTexture = new THREE.CanvasTexture(earthCanvas);
    earthTexture.colorSpace = THREE.SRGBColorSpace;
    earthTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const earthGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 96, 96);
    const earthMat = new THREE.MeshStandardMaterial({
      map: earthTexture,
      roughness: 0.92,
      metalness: 0.02,
    });
    scene.add(new THREE.Mesh(earthGeo, earthMat));

    // 2. Crisp 3D Vector Country Borders
    const bordersLine = createWorldBorders3D(GLOBE_RADIUS);
    scene.add(bordersLine);
    bordersLineRef.current = bordersLine;

    // 3. Observer Pin (Forest Green)
    const pinGroup = new THREE.Group();
    const pinGeo = new THREE.ConeGeometry(0.038, 0.16, 16);
    pinGeo.rotateX(Math.PI);
    const pinMesh = new THREE.Mesh(
      pinGeo,
      new THREE.MeshBasicMaterial({ color: 0x15803d }),
    );
    pinMesh.position.y = 0.08;
    pinGroup.add(pinMesh);

    const headMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0x166534 }),
    );
    headMesh.position.y = 0.16;
    pinGroup.add(headMesh);

    const beaconGeo = new THREE.RingGeometry(0.055, 0.085, 32);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: 0x15803d,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
    const beaconMesh = new THREE.Mesh(beaconGeo, beaconMat);
    beaconMesh.rotation.x = Math.PI / 2;
    pinGroup.add(beaconMesh);
    scene.add(pinGroup);
    userPinRef.current = pinGroup;

    // 4. Selected Satellite Marker (Cobalt + Ink)
    const satGroup = new THREE.Group();
    const coreMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0x1d4ed8 }),
    );
    satGroup.add(coreMesh);

    const panelMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.014, 0.055),
      new THREE.MeshStandardMaterial({ color: 0x14171a, roughness: 0.4 }),
    );
    satGroup.add(panelMesh);

    const ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.08, 0.115, 32),
      new THREE.MeshBasicMaterial({
        color: 0x1d4ed8,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      }),
    );
    ringMesh.rotation.x = Math.PI / 2;
    satGroup.add(ringMesh);
    scene.add(satGroup);
    satMeshRef.current = satGroup;

    // 5. 10,000-Satellite Swarm Buffers (Starlink ~9,000 cobalt + Other LEO ~1,000 ochre)
    const starlinkList = starlinkSatsRef.current;
    const otherList = otherSatsRef.current;

    const slPositions = new Float32Array(starlinkList.length * 3);
    const slGeo = new THREE.BufferGeometry();
    slGeo.setAttribute('position', new THREE.BufferAttribute(slPositions, 3));
    const slPoints = new THREE.Points(
      slGeo,
      new THREE.PointsMaterial({
        color: 0x2563eb,
        size: 0.026,
        transparent: true,
        opacity: 0.72,
      }),
    );
    scene.add(slPoints);
    starlinkPointsRef.current = slPoints;

    const otPositions = new Float32Array(otherList.length * 3);
    const otGeo = new THREE.BufferGeometry();
    otGeo.setAttribute('position', new THREE.BufferAttribute(otPositions, 3));
    const otPoints = new THREE.Points(
      otGeo,
      new THREE.PointsMaterial({
        color: 0xb45309,
        size: 0.038,
        transparent: true,
        opacity: 0.88,
      }),
    );
    scene.add(otPoints);
    otherPointsRef.current = otPoints;

    // Raycast click to select any of the 10,000 satellites on the globe
    const raycaster = new THREE.Raycaster();
    raycaster.params.Points.threshold = 0.055;
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moved > 5 || !onSelectRef.current) return;

      const rect = renderer.domElement.getBoundingClientRect();
      const mouse = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(mouse, camera);

      const otherHits = raycaster.intersectObject(otPoints);
      if (otherHits.length > 0 && otherHits[0].index !== undefined) {
        const picked = otherSatsRef.current[otherHits[0].index];
        if (picked) onSelectRef.current(picked);
        return;
      }

      const slHits = raycaster.intersectObject(slPoints);
      if (slHits.length > 0 && slHits[0].index !== undefined) {
        const picked = starlinkSatsRef.current[slHits[0].index];
        if (picked) onSelectRef.current(picked);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const handleResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    // Animation loop: propagate all 10,000 LEO satellites at ~7.6 km/s
    let animationFrameId: number;
    let simStartRealMs = performance.now();
    let simAnchorEpochMs = Date.now();
    let lastScale = timeScaleRef.current;

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      controls.update();

      const nowPerf = performance.now();
      if (lastScale !== timeScaleRef.current) {
        simAnchorEpochMs += (nowPerf - simStartRealMs) * lastScale;
        simStartRealMs = nowPerf;
        lastScale = timeScaleRef.current;
      }
      const simDate = new Date(simAnchorEpochMs + (nowPerf - simStartRealMs) * lastScale);

      // Update Starlink swarm buffer (~9,000)
      if (slPoints.visible) {
        const arr = (slGeo.attributes.position as THREE.BufferAttribute).array as Float32Array;
        const sats = starlinkSatsRef.current;
        for (let i = 0; i < sats.length; i++) {
          const g = getSatGeodeticAtTime(sats[i], simDate);
          writeLatLngAltToBuffer(g.lat, g.lng, g.alt, arr, i * 3);
        }
        slGeo.attributes.position.needsUpdate = true;
      }

      // Update Other LEO swarm buffer (~1,000)
      if (otPoints.visible) {
        const arr = (otGeo.attributes.position as THREE.BufferAttribute).array as Float32Array;
        const sats = otherSatsRef.current;
        for (let i = 0; i < sats.length; i++) {
          const g = getSatGeodeticAtTime(sats[i], simDate);
          writeLatLngAltToBuffer(g.lat, g.lng, g.alt, arr, i * 3);
        }
        otGeo.attributes.position.needsUpdate = true;
      }

      // Move selected satellite mesh smoothly
      const active = selectedSatRef.current;
      if (active) {
        const state = getLiveSatelliteState(active, simDate);
        satGroup.position.copy(state.position3D);
        satGroup.quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          state.position3D.clone().normalize(),
        );
        if (isFollowingRef.current) {
          controls.target.lerp(state.position3D, 0.08);
        }
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      cancelAnimationFrame(animationFrameId);
      controls.dispose();
      renderer.dispose();
      earthGeo.dispose();
      earthMat.dispose();
      earthTexture.dispose();
      slGeo.dispose();
      otGeo.dispose();
      if (container) container.innerHTML = '';
    };
  }, []);

  // Update Observer Pin and center camera on new observer coordinates
  useEffect(() => {
    if (!userPinRef.current) return;
    const pinPos = latLngAltToVector3(
      observerLocation.latitude,
      observerLocation.longitude,
      0,
      GLOBE_RADIUS,
    );
    userPinRef.current.position.copy(pinPos);
    userPinRef.current.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      pinPos.clone().normalize(),
    );

    if (cameraRef.current && controlsRef.current) {
      const dist = Math.max(4.8, cameraRef.current.position.length());
      cameraRef.current.position.copy(pinPos.clone().normalize().multiplyScalar(dist));
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
      setIsFollowingSat(false);
    }
  }, [observerLocation]);

  // Update Selected Satellite Orbit Spline & Ground Track
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || !selectedSat) return;

    if (orbitLineRef.current) {
      scene.remove(orbitLineRef.current);
      orbitLineRef.current.geometry.dispose();
      (orbitLineRef.current.material as THREE.Material).dispose();
      orbitLineRef.current = null;
    }
    if (groundTrackLineRef.current) {
      scene.remove(groundTrackLineRef.current);
      groundTrackLineRef.current.geometry.dispose();
      (groundTrackLineRef.current.material as THREE.Material).dispose();
      groundTrackLineRef.current = null;
    }

    const orbitPoints = computeOrbitPath3D(selectedSat, 240);
    if (orbitPoints.length > 1) {
      const orbitGeo = new THREE.BufferGeometry().setFromPoints(orbitPoints);
      const orbitLine = new THREE.Line(
        orbitGeo,
        new THREE.LineBasicMaterial({
          color: 0x1d4ed8,
          transparent: true,
          opacity: showOrbit ? 0.9 : 0,
        }),
      );
      scene.add(orbitLine);
      orbitLineRef.current = orbitLine;
    }

    const groundPoints = computeGroundTrack3D(selectedSat, 180);
    if (groundPoints.length > 1) {
      const groundGeo = new THREE.BufferGeometry().setFromPoints(groundPoints);
      const groundLine = new THREE.Line(
        groundGeo,
        new THREE.LineBasicMaterial({
          color: 0x64748b,
          transparent: true,
          opacity: showGroundTrack ? 0.5 : 0,
        }),
      );
      scene.add(groundLine);
      groundTrackLineRef.current = groundLine;
    }
  }, [selectedSat, showOrbit, showGroundTrack]);

  // 1 Hz HUD readout + Line-of-Sight vector
  useEffect(() => {
    if (!selectedSat) return;

    const updateReadout = () => {
      const state = getLiveSatelliteState(selectedSat, new Date());
      setLiveInfo({
        alt: Math.round(state.alt),
        vel: Number(state.velocityKmS.toFixed(2)),
        lat: Number(state.lat.toFixed(2)),
        lng: Number(state.lng.toFixed(2)),
      });

      const scene = sceneRef.current;
      if (!scene) return;

      if (losLineRef.current) {
        scene.remove(losLineRef.current);
        losLineRef.current.geometry.dispose();
        (losLineRef.current.material as THREE.Material).dispose();
        losLineRef.current = null;
      }

      const obsPos = latLngAltToVector3(
        observerLocation.latitude,
        observerLocation.longitude,
        0,
        GLOBE_RADIUS,
      );
      const obsNormal = obsPos.clone().normalize();
      const toSat = state.position3D.clone().sub(obsPos);
      if (toSat.clone().normalize().dot(obsNormal) > 0.1) {
        const losGeo = new THREE.BufferGeometry().setFromPoints([obsPos, state.position3D]);
        const losLine = new THREE.Line(
          losGeo,
          new THREE.LineDashedMaterial({
            color: 0x15803d,
            dashSize: 0.08,
            gapSize: 0.05,
            transparent: true,
            opacity: 0.75,
          }),
        );
        losLine.computeLineDistances();
        scene.add(losLine);
        losLineRef.current = losLine;
      }
    };

    updateReadout();
    const interval = setInterval(updateReadout, 1000);
    return () => clearInterval(interval);
  }, [selectedSat, observerLocation]);

  useEffect(() => {
    if (bordersLineRef.current) bordersLineRef.current.visible = showBorders;
  }, [showBorders]);

  useEffect(() => {
    if (starlinkPointsRef.current) starlinkPointsRef.current.visible = showSwarm;
    if (otherPointsRef.current) otherPointsRef.current.visible = showSwarm;
  }, [showSwarm]);

  const handleZoom = useCallback((delta: number) => {
    if (!controlsRef.current || !cameraRef.current) return;
    const dir = new THREE.Vector3();
    cameraRef.current.getWorldDirection(dir);
    cameraRef.current.position.addScaledVector(dir, delta);
    controlsRef.current.update();
  }, []);

  const handleResetCamera = useCallback(() => {
    if (!controlsRef.current || !cameraRef.current) return;
    controlsRef.current.target.set(0, 0, 0);
    cameraRef.current.position.set(0, 3.3, 6.4);
    controlsRef.current.update();
    setIsFollowingSat(false);
  }, []);

  const handleCenterObserver = useCallback(() => {
    if (!controlsRef.current || !cameraRef.current) return;
    const obsPos = latLngAltToVector3(
      observerLocation.latitude,
      observerLocation.longitude,
      0,
      GLOBE_RADIUS,
    );
    cameraRef.current.position.copy(obsPos.clone().multiplyScalar(2.2));
    controlsRef.current.target.set(0, 0, 0);
    controlsRef.current.update();
  }, [observerLocation]);

  return (
    <div className="relative w-full h-full min-h-[420px] lg:min-h-[560px] bg-[#eae6dd] rounded-xl border border-vc-border overflow-hidden flex flex-col">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing flex-1" />

      {/* Top Left Overlay: Active Tracked Object + 10k Shell Summary */}
      <div className="absolute top-3 left-3 z-10 flex flex-col gap-1.5 pointer-events-none">
        <div className="bg-vc-surface/95 px-3 py-2 rounded-lg border border-vc-border flex items-center gap-2.5">
          <SatIcon className="w-4 h-4 text-vc-accent shrink-0" />
          <div>
            <div className="text-[10px] uppercase font-mono tracking-wider text-vc-dim">
              Active Track
            </div>
            <div className="text-sm font-semibold text-vc-text tracking-tight">
              {selectedSat?.name || 'Select a satellite'}
            </div>
          </div>
        </div>

        {liveInfo && (
          <div className="bg-vc-surface/95 px-3 py-1.5 rounded-lg border border-vc-border text-[11px] font-mono tabular-nums text-vc-muted flex items-center gap-3">
            <span>
              ALT <strong className="text-vc-text">{liveInfo.alt} km</strong>
            </span>
            <span>
              VEL <strong className="text-vc-text">{liveInfo.vel.toFixed(2)} km/s</strong>
            </span>
          </div>
        )}
      </div>

      {/* Top Right Overlay: Camera Controls */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-1 bg-vc-surface/95 p-1 rounded-lg border border-vc-border">
        <button
          type="button"
          onClick={handleCenterObserver}
          title="Center on observer location"
          aria-label="Center on observer location"
          className="p-2 rounded-md text-vc-muted hover:text-vc-text hover:bg-vc-surface-alt active:bg-vc-hover focus-visible:outline-2 focus-visible:outline-vc-accent transition-colors cursor-pointer"
        >
          <Crosshair className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setIsFollowingSat(!isFollowingSat)}
          title={isFollowingSat ? 'Stop following satellite' : 'Follow selected satellite'}
          aria-pressed={isFollowingSat}
          className={`p-2 rounded-md transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-vc-accent ${
            isFollowingSat
              ? 'bg-vc-accent-soft text-vc-accent'
              : 'text-vc-muted hover:text-vc-text hover:bg-vc-surface-alt'
          }`}
        >
          <Eye className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleResetCamera}
          title="Reset camera"
          aria-label="Reset camera"
          className="p-2 rounded-md text-vc-muted hover:text-vc-text hover:bg-vc-surface-alt active:bg-vc-hover focus-visible:outline-2 focus-visible:outline-vc-accent transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
        <div className="h-4 w-px bg-vc-border mx-0.5" />
        <button
          type="button"
          onClick={() => handleZoom(0.8)}
          title="Zoom in"
          aria-label="Zoom in"
          className="p-2 rounded-md text-vc-muted hover:text-vc-text hover:bg-vc-surface-alt active:bg-vc-hover focus-visible:outline-2 focus-visible:outline-vc-accent transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => handleZoom(-0.8)}
          title="Zoom out"
          aria-label="Zoom out"
          className="p-2 rounded-md text-vc-muted hover:text-vc-text hover:bg-vc-surface-alt active:bg-vc-hover focus-visible:outline-2 focus-visible:outline-vc-accent transition-colors cursor-pointer"
        >
          <Minus className="w-4 h-4" />
        </button>
      </div>

      {/* Bottom Left Overlay: Layer Toggles & Orbit Speed */}
      <div className="absolute bottom-3 left-3 z-10 flex flex-wrap items-center gap-1.5">
        <div className="bg-vc-surface/95 px-2 py-1 rounded-lg border border-vc-border flex items-center gap-1 text-xs font-mono">
          <Layers className="w-3.5 h-3.5 text-vc-dim mr-1" />
          {[
            { label: 'Orbit', active: showOrbit, toggle: () => setShowOrbit(!showOrbit) },
            { label: 'Track', active: showGroundTrack, toggle: () => setShowGroundTrack(!showGroundTrack) },
            { label: 'Borders', active: showBorders, toggle: () => setShowBorders(!showBorders) },
            { label: '10k LEO', active: showSwarm, toggle: () => setShowSwarm(!showSwarm) },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.toggle}
              aria-pressed={item.active}
              className={`px-2 py-1 rounded-md transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-vc-accent ${
                item.active
                  ? 'bg-vc-accent-soft text-vc-accent font-semibold'
                  : 'text-vc-muted hover:text-vc-text hover:bg-vc-surface-alt'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setTimeScale(timeScale === 1 ? 15 : 1)}
          aria-pressed={timeScale === 15}
          className={`px-2.5 py-1.5 rounded-lg border text-xs font-mono transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-vc-accent ${
            timeScale === 15
              ? 'bg-vc-accent-soft border-vc-accent text-vc-accent font-semibold'
              : 'bg-vc-surface/95 border-vc-border text-vc-muted hover:text-vc-text'
          }`}
        >
          {timeScale === 1 ? '1x Real' : '15x Sim'}
        </button>
      </div>

      {/* Bottom Right Overlay: Legend */}
      <div className="hidden sm:flex absolute bottom-3 right-3 z-10 bg-vc-surface/95 px-3 py-1.5 rounded-lg border border-vc-border text-[11px] font-mono text-vc-muted items-center gap-3 pointer-events-none">
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#2563eb]" />
          Starlink (~9,000)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#b45309]" />
          Other LEO (~1,000)
        </span>
      </div>
    </div>
  );
}
