'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  APIProvider,
  Map,
  AdvancedMarker,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Phone,
  ShieldCheck,
  Radio,
  Play,
  Pause,
  RotateCcw,
  Layers,
  ExternalLink,
  Mail,
  MapPin,
} from 'lucide-react';
import { BloodGroupBadge } from '@/components/blood/BloodGroupBadge';
import { BloodGroup } from '@/lib/types';

interface DonorLiveTrackingMapProps {
  donorName: string;
  donorBloodGroup?: BloodGroup;
  donorPhone?: string;
  donorEmail?: string;
  donorCity?: string;
  donorArea?: string;
  hospitalName: string;
  hospitalCity?: string;
  initialEta?: string;
  requestId: string;
}

const CITY_COORDINATES: Record<string, { lat: number; lng: number }> = {
  'New Delhi': { lat: 28.5703, lng: 77.2081 },
  'Delhi NCR': { lat: 28.5703, lng: 77.2081 },
  Mumbai: { lat: 19.0034, lng: 72.8427 },
  Bengaluru: { lat: 12.9634, lng: 77.5756 },
  Hyderabad: { lat: 17.3753, lng: 78.4738 },
  Chennai: { lat: 13.0805, lng: 80.2789 },
  Kolkata: { lat: 22.5735, lng: 88.3639 },
  Pune: { lat: 18.5262, lng: 73.8742 },
  Ahmedabad: { lat: 23.03, lng: 72.58 },
};

function RouteOverlay({
  path,
  activePosition,
}: {
  path: Array<{ lat: number; lng: number }>;
  activePosition: { lat: number; lng: number };
}) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');

  useEffect(() => {
    if (!map || !mapsLib) return;
    const polyline = new mapsLib.Polyline({
      path,
      geodesic: true,
      strokeColor: '#EF4444',
      strokeOpacity: 0.85,
      strokeWeight: 5,
      map,
    });
    return () => {
      polyline.setMap(null);
    };
  }, [map, mapsLib, path]);

  useEffect(() => {
    if (map && activePosition) {
      map.panTo(activePosition);
    }
  }, [map, activePosition]);

  return null;
}

export function DonorLiveTrackingMap({
  donorName,
  donorBloodGroup = 'O+',
  donorPhone = '+91 98765 43210',
  donorEmail,
  donorCity,
  donorArea,
  hospitalName,
  hospitalCity = 'New Delhi',
  initialEta = '20-30 mins',
}: DonorLiveTrackingMapProps) {
  const googleApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() || '';
  const hasValidGoogleKey = Boolean(
    googleApiKey && googleApiKey !== 'YOUR_GOOGLE_MAPS_API_KEY_HERE'
  );

  const [mapEngine, setMapEngine] = useState<'google' | 'tactical'>(
    hasValidGoogleKey ? 'google' : 'tactical'
  );

  const hospitalCenter = CITY_COORDINATES[hospitalCity] || CITY_COORDINATES['New Delhi'];

  const routeWaypoints = useRef<Array<{ lat: number; lng: number }>>([
    { lat: hospitalCenter.lat + 0.038, lng: hospitalCenter.lng + 0.025 },
    { lat: hospitalCenter.lat + 0.027, lng: hospitalCenter.lng + 0.018 },
    { lat: hospitalCenter.lat + 0.018, lng: hospitalCenter.lng + 0.011 },
    { lat: hospitalCenter.lat + 0.009, lng: hospitalCenter.lng + 0.004 },
    { lat: hospitalCenter.lat, lng: hospitalCenter.lng },
  ]).current;

  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isSimulating, setIsSimulating] = useState(true);
  const [distanceRemainingKm, setDistanceRemainingKm] = useState(4.2);
  const [liveEtaMins, setLiveEtaMins] = useState(18);
  const [speedKmh, setSpeedKmh] = useState(34);
  const [transitStatus, setTransitStatus] = useState<
    'En Route' | 'Arriving Soon' | 'Arrived at Blood Bank'
  >('En Route');

  useEffect(() => {
    if (!isSimulating) return;

    const interval = setInterval(() => {
      setCurrentStepIndex((prev) => {
        if (prev >= routeWaypoints.length - 1) {
          setTransitStatus('Arrived at Blood Bank');
          setDistanceRemainingKm(0);
          setLiveEtaMins(0);
          setSpeedKmh(0);
          setIsSimulating(false);
          return prev;
        }

        const next = prev + 1;
        const total = routeWaypoints.length - 1;
        const remainingRatio = (total - next) / total;

        setDistanceRemainingKm(Number((4.2 * remainingRatio).toFixed(1)));
        setLiveEtaMins(Math.max(1, Math.round(18 * remainingRatio)));
        setSpeedKmh(next === total ? 0 : Math.floor(28 + Math.random() * 14));

        if (next === total) {
          setTransitStatus('Arrived at Blood Bank');
        } else if (next === total - 1) {
          setTransitStatus('Arriving Soon');
        } else {
          setTransitStatus('En Route');
        }

        return next;
      });
    }, 4500);

    return () => clearInterval(interval);
  }, [isSimulating, routeWaypoints.length]);

  const handleResetSimulation = () => {
    setCurrentStepIndex(0);
    setDistanceRemainingKm(4.2);
    setLiveEtaMins(18);
    setSpeedKmh(34);
    setTransitStatus('En Route');
    setIsSimulating(true);
  };

  const activePosition = routeWaypoints[currentStepIndex] || routeWaypoints[0];

  return (
    <div
      id="live-tracking"
      className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xl overflow-hidden space-y-0"
    >
      {/* Header Bar */}
      <div className="p-4 sm:p-5 bg-gradient-to-r from-red-600 via-rose-600 to-red-700 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <div className="relative">
            <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center font-bold text-lg">
              🩸
            </div>
            <span className="absolute -top-1 -right-1 flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
            </span>
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h3 className="font-black text-sm sm:text-base tracking-tight">
                Live Donor Transit Tracking
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm">
                {initialEta}
              </span>
            </div>
            <p className="text-xs text-red-100 flex items-center gap-1.5 mt-0.5">
              <span>
                {donorName} is traveling to <strong>{hospitalName}</strong>
              </span>
            </p>
          </div>
        </div>

        {/* Live Metrics Pill */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="bg-black/30 backdrop-blur-md px-3 py-1.5 rounded-xl text-right">
            <span className="text-[10px] text-red-200 block uppercase font-semibold">Live ETA</span>
            <span className="text-sm font-black font-mono">
              {transitStatus === 'Arrived at Blood Bank' ? 'ARRIVED ✅' : `~${liveEtaMins} mins`}
            </span>
          </div>
          <div className="bg-black/30 backdrop-blur-md px-3 py-1.5 rounded-xl text-right">
            <span className="text-[10px] text-red-200 block uppercase font-semibold">
              Remaining
            </span>
            <span className="text-sm font-black font-mono">{distanceRemainingKm} km</span>
          </div>
        </div>
      </div>

      {/* Map Viewport Area (explicit height prevents 0x0 collapse) */}
      <div className="relative h-[360px] sm:h-[420px] w-full bg-slate-950 overflow-hidden">
        {mapEngine === 'google' && hasValidGoogleKey ? (
          <APIProvider apiKey={googleApiKey} language="en" region="IN">
            <Map
              defaultCenter={hospitalCenter}
              defaultZoom={13}
              mapId="DEMO_MAP_ID"
              internalUsageAttributionIds={['gmp_git_agentskills_v1']}
              gestureHandling="greedy"
              streetViewControl={false}
              className="w-full h-full"
            >
              <RouteOverlay path={routeWaypoints} activePosition={activePosition} />

              <AdvancedMarker position={activePosition} title={`${donorName} (Live Donor)`}>
                <div className="flex flex-col items-center">
                  <div className="w-10 h-10 rounded-full bg-red-600 text-white border-2 border-white shadow-lg flex items-center justify-center text-base">
                    🚗
                  </div>
                  <span className="mt-1 px-2 py-0.5 rounded-md bg-slate-900/90 text-white text-[10px] font-bold shadow">
                    {donorName}
                  </span>
                </div>
              </AdvancedMarker>

              <AdvancedMarker position={hospitalCenter} title={hospitalName}>
                <div className="flex flex-col items-center">
                  <div className="w-10 h-10 rounded-full bg-emerald-600 text-white border-2 border-white shadow-lg flex items-center justify-center text-base">
                    🏥
                  </div>
                  <span className="mt-1 px-2 py-0.5 rounded-md bg-slate-900/90 text-emerald-300 text-[10px] font-bold shadow">
                    {hospitalName}
                  </span>
                </div>
              </AdvancedMarker>
            </Map>
          </APIProvider>
        ) : (
          <div className="w-full h-full relative bg-[#0b1320] flex items-center justify-center overflow-hidden">
            <div
              className="absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  'radial-gradient(#38bdf8 1px, transparent 1px), radial-gradient(#38bdf8 1px, #0b1320 1px)',
                backgroundSize: '40px 40px',
              }}
            />

            <div className="absolute w-[450px] h-[450px] rounded-full border border-cyan-500/15 animate-pulse" />
            <div className="absolute w-[300px] h-[300px] rounded-full border border-cyan-500/25" />
            <div className="absolute w-[150px] h-[150px] rounded-full border border-cyan-500/40" />

            <svg className="absolute inset-0 w-full h-full pointer-events-none">
              <defs>
                <linearGradient id="routeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#EF4444" stopOpacity="0.9" />
                  <stop offset="100%" stopColor="#10B981" stopOpacity="0.9" />
                </linearGradient>
              </defs>
              <line
                x1="22%"
                y1="25%"
                x2="78%"
                y2="75%"
                stroke="url(#routeGrad)"
                strokeWidth="4"
                strokeDasharray="6 6"
                className="animate-pulse"
              />
            </svg>

            <div
              className="absolute transition-all duration-1000 ease-in-out z-20 flex flex-col items-center"
              style={{
                left: `${22 + (currentStepIndex / (routeWaypoints.length - 1)) * 56}%`,
                top: `${25 + (currentStepIndex / (routeWaypoints.length - 1)) * 50}%`,
                transform: 'translate(-50%, -50%)',
              }}
            >
              <div className="relative">
                <span className="absolute -inset-2 rounded-full bg-red-500/40 animate-ping" />
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-red-600 to-rose-500 text-white flex items-center justify-center font-bold shadow-lg shadow-red-500/50 border-2 border-white">
                  🚗
                </div>
              </div>
              <div className="mt-1 bg-black/80 backdrop-blur-md px-2.5 py-0.5 rounded-lg border border-red-500/40 text-center whitespace-nowrap">
                <span className="text-[11px] font-black text-white">{donorName}</span>
                <span className="text-[9px] text-red-400 block font-mono">{speedKmh} km/h</span>
              </div>
            </div>

            <div
              className="absolute z-10 flex flex-col items-center"
              style={{ left: '78%', top: '75%', transform: 'translate(-50%, -50%)' }}
            >
              <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center font-bold text-xl shadow-lg shadow-emerald-500/50 border-2 border-white animate-bounce">
                🏥
              </div>
              <div className="mt-1 bg-black/80 backdrop-blur-md px-2.5 py-0.5 rounded-lg border border-emerald-500/40 text-center whitespace-nowrap">
                <span className="text-[11px] font-black text-emerald-300">{hospitalName}</span>
                <span className="text-[9px] text-slate-400 block font-mono">Blood Bank Unit</span>
              </div>
            </div>
          </div>
        )}

        {/* Floating Real-Time Status HUD Card */}
        <div className="absolute top-3 left-3 z-30 max-w-[280px] bg-slate-900/90 dark:bg-slate-900/95 backdrop-blur-md p-3 rounded-2xl border border-slate-700/80 shadow-2xl space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold tracking-wider text-slate-400 uppercase flex items-center gap-1">
              <Radio className="w-3 h-3 text-red-500 animate-pulse" />
              Live Telemetry
            </span>
            <span
              className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                transitStatus === 'Arrived at Blood Bank'
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
              }`}
            >
              {transitStatus}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-slate-800">
            <div>
              <span className="text-[10px] text-slate-400 block">Current Speed</span>
              <span className="font-mono font-bold text-slate-200">{speedKmh} km/h</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block">Coordinates</span>
              <span className="font-mono font-bold text-slate-200 text-[10px]">
                {activePosition.lat.toFixed(4)}, {activePosition.lng.toFixed(4)}
              </span>
            </div>
          </div>

          <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
            <div
              className="bg-gradient-to-r from-red-500 to-emerald-500 h-full transition-all duration-700"
              style={{ width: `${(currentStepIndex / (routeWaypoints.length - 1)) * 100}%` }}
            />
          </div>
        </div>

        {/* Engine Toggle & Simulator Controls */}
        <div className="absolute bottom-3 right-3 z-30 flex items-center space-x-1.5 bg-slate-900/90 backdrop-blur-md p-1.5 rounded-2xl border border-slate-700/80 shadow-xl">
          {hasValidGoogleKey && (
            <button
              onClick={() => setMapEngine((prev) => (prev === 'google' ? 'tactical' : 'google'))}
              className="px-2.5 py-1 rounded-xl text-[11px] font-bold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 transition flex items-center gap-1"
            >
              <Layers className="w-3 h-3 text-cyan-400" />
              {mapEngine === 'google' ? 'Tactical Radar' : 'Google Maps'}
            </button>
          )}

          <button
            onClick={() => setIsSimulating((prev) => !prev)}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white transition"
            title={isSimulating ? 'Pause Transit Simulation' : 'Resume Transit Simulation'}
          >
            {isSimulating ? (
              <Pause className="w-3.5 h-3.5" />
            ) : (
              <Play className="w-3.5 h-3.5 text-emerald-400" />
            )}
          </button>

          <button
            onClick={handleResetSimulation}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white transition"
            title="Reset Route Simulation"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Donor Personal Information & Action Footer Bar */}
      <div className="p-4 sm:p-5 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start space-x-3.5">
          <div className="w-11 h-11 rounded-2xl bg-red-100 dark:bg-red-950/80 text-medical-red flex items-center justify-center font-bold text-base shadow-sm shrink-0">
            {donorName.charAt(0)}
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-black text-slate-900 dark:text-white text-sm sm:text-base truncate">
                {donorName}
              </span>
              <BloodGroupBadge bloodGroup={donorBloodGroup} size="sm" />
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                Verified Donor
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1 font-mono font-semibold text-slate-700 dark:text-slate-300">
                <Phone className="w-3 h-3 text-[#BB2B29]" />
                {donorPhone}
              </span>
              {donorEmail && (
                <span className="inline-flex items-center gap-1">
                  <Mail className="w-3 h-3 text-slate-400" />
                  {donorEmail}
                </span>
              )}
              {(donorArea || donorCity) && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-slate-400" />
                  {[donorArea, donorCity].filter(Boolean).join(', ')}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-2 shrink-0">
          <a
            href={`tel:${donorPhone.replace(/\s+/g, '')}`}
            className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-xs shadow-md hover:bg-slate-800 dark:hover:bg-slate-100 transition flex items-center justify-center gap-1.5"
          >
            <Phone className="w-3.5 h-3.5" />
            <span>Call Donor</span>
          </a>

          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
              hospitalName + ', ' + hospitalCity
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs transition flex items-center gap-1.5"
            title="Open in Google Maps Directions"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Directions</span>
          </a>
        </div>
      </div>

      {/* Legal & Privacy Disclosure Banner */}
      <div className="px-4 py-2.5 bg-emerald-50/70 dark:bg-emerald-950/30 border-t border-emerald-200/60 dark:border-emerald-800/50 flex items-center gap-2 text-[11px] text-emerald-800 dark:text-emerald-300">
        <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
        <span>
          <strong>Live Transit Disclosure:</strong> Coordinates are broadcast in real-time under{' '}
          <a
            href="/privacy#donor-tracking"
            target="_blank"
            className="underline font-bold hover:text-emerald-900"
          >
            Privacy Policy Section 4
          </a>{' '}
          solely while donor is traveling to the donation hub. Tracking automatically halts upon
          arrival.
        </span>
      </div>
    </div>
  );
}
