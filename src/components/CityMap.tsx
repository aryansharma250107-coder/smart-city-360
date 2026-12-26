import { useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  InfoWindow,
  useMap,
  type MapMouseEvent,
} from '@vis.gl/react-google-maps';
import { Building2, MapPin, Lightbulb, Crosshair, Flame, Landmark, Hammer, Trash2, ShieldAlert, Layers } from 'lucide-react';
import { CITY_CENTER, humanizeLabel } from '../lib/roles.ts';
import { useI18n } from '../lib/i18n.tsx';

export interface MapDepartment {
  id: number;
  name: string;
  code: string;
  category: string;
  address: string;
  phone: string;
  lat: number;
  lng: number;
}

export interface MapComplaint {
  id: number;
  trackingId: string;
  title: string;
  departmentName: string;
  status: string;
  priority: string;
  ward: string;
  address: string;
  lat: number;
  lng: number;
}

export interface MapStreetlight {
  id: number;
  poleCode: string;
  ward: string;
  roadName: string;
  wattage: number;
  type: string;
  status: string;
  lat: number;
  lng: number;
}

export interface MapFacility {
  id: number;
  facilityCode: string;
  name: string;
  facilityType: string;
  ward: string;
  address: string;
  openingHours: string;
  contactPhone: string;
  accessibility: string;
  status: string;
  lat: number;
  lng: number;
}

export interface MapRoadProject {
  id: number;
  projectCode: string;
  title: string;
  category: string;
  ward: string;
  contractor: string;
  progressPercent: number;
  status: string;
  lat: number;
  lng: number;
}

export interface MapWasteHub {
  id: number;
  routeCode: string;
  zoneName: string;
  ward: string;
  vehicleNumber: string;
  driverName: string;
  pickupWindow: string;
  segregationCompliance: number;
  status: string;
  lat: number;
  lng: number;
}

export interface MapEmergencyHub {
  id: number;
  code: string;
  name: string;
  serviceType: string;
  ward: string;
  phone: string;
  lat: number;
  lng: number;
}

interface CityMapProps {
  heightClass?: string;
  selectable?: boolean;
  selectedCoords?: { lat: number; lng: number } | null;
  onSelectCoords?: (coords: { lat: number; lng: number }) => void;
  showFilters?: boolean;
  defaultHeatmap?: boolean;
  defaultFacilities?: boolean;
}

type SelectedItem =
  | { kind: 'department'; data: MapDepartment }
  | { kind: 'complaint'; data: MapComplaint }
  | { kind: 'light'; data: MapStreetlight }
  | { kind: 'facility'; data: MapFacility }
  | { kind: 'road'; data: MapRoadProject }
  | { kind: 'waste'; data: MapWasteHub }
  | { kind: 'emergency'; data: MapEmergencyHub };

interface MapsCircleLike {
  setMap: (map: unknown) => void;
}

type MapsCircleCtor = new (opts: {
  map: unknown;
  center: { lat: number; lng: number };
  radius: number;
  fillColor: string;
  fillOpacity: number;
  strokeColor?: string;
  strokeOpacity: number;
  strokeWeight?: number;
  clickable: boolean;
}) => MapsCircleLike;

function ComplaintHeatmapOverlay({
  complaints,
  enabled,
}: {
  complaints: MapComplaint[];
  enabled: boolean;
}) {
  const map = useMap();
  const circlesRef = useRef<MapsCircleLike[]>([]);

  useEffect(() => {
    circlesRef.current.forEach((c) => c.setMap(null));
    circlesRef.current = [];

    const googleGlobal = (
      window as unknown as { google?: { maps?: { Circle?: MapsCircleCtor } } }
    ).google;
    const CircleCtor = googleGlobal?.maps?.Circle;
    if (!map || !enabled || !CircleCtor) return;

    const groups: Record<string, { lat: number; lng: number; weight: number; count: number }> = {};
    for (const c of complaints) {
      const key = c.ward || `${c.lat.toFixed(2)}-${c.lng.toFixed(2)}`;
      const g = groups[key] ?? { lat: 0, lng: 0, weight: 0, count: 0 };
      const priorityWeight = c.priority === 'critical' ? 3 : c.priority === 'high' ? 2 : 1;
      const activeFactor = c.status === 'resolved' || c.status === 'closed' ? 0.5 : 1;
      g.lat += c.lat;
      g.lng += c.lng;
      g.weight += priorityWeight * activeFactor;
      g.count += 1;
      groups[key] = g;
    }

    const nextCircles: MapsCircleLike[] = [];
    for (const g of Object.values(groups)) {
      const center = { lat: g.lat / g.count, lng: g.lng / g.count };
      const color = g.weight >= 5 ? '#dc2626' : g.weight >= 2.5 ? '#d97706' : '#2563eb';
      const outer = new CircleCtor({
        map,
        center,
        radius: 340 + g.weight * 85,
        fillColor: color,
        fillOpacity: 0.14,
        strokeColor: color,
        strokeOpacity: 0.35,
        strokeWeight: 1,
        clickable: false,
      });
      const inner = new CircleCtor({
        map,
        center,
        radius: 170 + g.weight * 38,
        fillColor: color,
        fillOpacity: 0.24,
        strokeOpacity: 0,
        clickable: false,
      });
      nextCircles.push(outer, inner);
    }

    circlesRef.current = nextCircles;
    return () => {
      circlesRef.current.forEach((c) => c.setMap(null));
      circlesRef.current = [];
    };
  }, [map, complaints, enabled]);

  return null;
}

const WARD_POLYGONS: { name: string; color: string; path: { lat: number; lng: number }[] }[] = [
  { name: 'Ward 1 - Central', color: '#1d4ed8', path: [{ lat: 12.979, lng: 77.589 }, { lat: 12.979, lng: 77.599 }, { lat: 12.973, lng: 77.599 }, { lat: 12.973, lng: 77.589 }] },
  { name: 'Ward 2 - Riverfront', color: '#0284c7', path: [{ lat: 12.986, lng: 77.578 }, { lat: 12.986, lng: 77.589 }, { lat: 12.977, lng: 77.589 }, { lat: 12.977, lng: 77.578 }] },
  { name: 'Ward 3 - Civic Plaza', color: '#4f46e5', path: [{ lat: 12.976, lng: 77.599 }, { lat: 12.976, lng: 77.609 }, { lat: 12.968, lng: 77.609 }, { lat: 12.968, lng: 77.599 }] },
  { name: 'Ward 4 - Northgate', color: '#0f766e', path: [{ lat: 12.991, lng: 77.592 }, { lat: 12.991, lng: 77.604 }, { lat: 12.981, lng: 77.604 }, { lat: 12.981, lng: 77.592 }] },
  { name: 'Ward 5 - Industrial Park', color: '#d97706', path: [{ lat: 12.966, lng: 77.581 }, { lat: 12.966, lng: 77.592 }, { lat: 12.956, lng: 77.592 }, { lat: 12.956, lng: 77.581 }] },
  { name: 'Ward 6 - Greenbelt', color: '#059669', path: [{ lat: 12.962, lng: 77.606 }, { lat: 12.962, lng: 77.619 }, { lat: 12.951, lng: 77.619 }, { lat: 12.951, lng: 77.606 }] },
  { name: 'Ward 7 - Westend', color: '#7c3aed', path: [{ lat: 12.970, lng: 77.570 }, { lat: 12.970, lng: 77.581 }, { lat: 12.960, lng: 77.581 }, { lat: 12.960, lng: 77.570 }] },
  { name: 'Ward 8 - Harbor District', color: '#0891b2', path: [{ lat: 12.973, lng: 77.612 }, { lat: 12.973, lng: 77.624 }, { lat: 12.963, lng: 77.624 }, { lat: 12.963, lng: 77.612 }] },
];

type MapsPolygonCtor = new (opts: {
  map: unknown;
  paths: { lat: number; lng: number }[];
  fillColor: string;
  fillOpacity: number;
  strokeColor: string;
  strokeOpacity: number;
  strokeWeight: number;
  clickable: boolean;
}) => MapsCircleLike;

function WardBoundariesOverlay({ enabled }: { enabled: boolean }) {
  const map = useMap();
  const polysRef = useRef<MapsCircleLike[]>([]);

  useEffect(() => {
    polysRef.current.forEach((p) => p.setMap(null));
    polysRef.current = [];
    const googleGlobal = (
      window as unknown as { google?: { maps?: { Polygon?: MapsPolygonCtor } } }
    ).google;
    const PolyCtor = googleGlobal?.maps?.Polygon;
    if (!map || !enabled || !PolyCtor) return;

    polysRef.current = WARD_POLYGONS.map(
      (w) =>
        new PolyCtor({
          map,
          paths: w.path,
          fillColor: w.color,
          fillOpacity: 0.08,
          strokeColor: w.color,
          strokeOpacity: 0.65,
          strokeWeight: 1.5,
          clickable: false,
        }),
    );

    return () => {
      polysRef.current.forEach((p) => p.setMap(null));
      polysRef.current = [];
    };
  }, [map, enabled]);

  return null;
}

export function CityMap({
  heightClass = 'h-[500px]',
  selectable = false,
  selectedCoords = null,
  onSelectCoords,
  showFilters = true,
  defaultHeatmap = false,
  defaultFacilities = false,
}: CityMapProps) {
  const { t, language, tDept, tStatus, tWard, tPriority } = useI18n();
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const [departments, setDepartments] = useState<MapDepartment[]>([]);
  const [complaints, setComplaints] = useState<MapComplaint[]>([]);
  const [lights, setLights] = useState<MapStreetlight[]>([]);
  const [facilities, setFacilities] = useState<MapFacility[]>([]);
  const [roadProjects, setRoadProjects] = useState<MapRoadProject[]>([]);
  const [wasteHubs, setWasteHubs] = useState<MapWasteHub[]>([]);
  const [emergencyHubs, setEmergencyHubs] = useState<MapEmergencyHub[]>([]);
  const [showComplaints, setShowComplaints] = useState(true);
  const [showDepartments, setShowDepartments] = useState(true);
  const [showLights, setShowLights] = useState(false);
  const [showFacilities, setShowFacilities] = useState(defaultFacilities);
  const [showHeatmap, setShowHeatmap] = useState(defaultHeatmap);
  const [showWards, setShowWards] = useState(false);
  const [showRoads, setShowRoads] = useState(false);
  const [showWaste, setShowWaste] = useState(false);
  const [showEmergency, setShowEmergency] = useState(false);
  const [selected, setSelected] = useState<SelectedItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/public/map-points').then((res) => {
        if (!res.ok) throw new Error('Unable to load city map markers.');
        return res.json();
      }),
      fetch('/api/facilities')
        .then((res) => (res.ok ? res.json() : { facilities: [] }))
        .catch(() => ({ facilities: [] })),
    ])
      .then(([mapData, facData]) => {
        if (!active) return;
        setDepartments(mapData.departments ?? []);
        setComplaints(mapData.complaints ?? []);
        setLights(mapData.streetlights ?? []);
        setRoadProjects(mapData.roadProjects ?? []);
        setWasteHubs(mapData.wasteHubs ?? []);
        setEmergencyHubs(mapData.emergencyHubs ?? []);
        setFacilities(facData.facilities ?? []);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Unable to load map points.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleMapClick = (event: MapMouseEvent) => {
    if (!selectable || !onSelectCoords) return;
    const latLng = event.detail.latLng;
    if (latLng) {
      onSelectCoords({ lat: Number(latLng.lat.toFixed(6)), lng: Number(latLng.lng.toFixed(6)) });
    }
  };

  if (!apiKey) {
    return (
      <div className={`${heightClass} w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex flex-col items-center justify-center p-6 text-center`}>
        <MapPin className="w-8 h-8 text-slate-400 mb-3" />
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Google Maps Platform key unavailable</p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md">
          Configure VITE_GOOGLE_MAPS_API_KEY in Settings &gt; Secrets to display live interactive city tiles and GIS layers.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {showFilters && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setShowComplaints((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                showComplaints
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <MapPin className="w-3.5 h-3.5 text-red-600" />
              {t('map.layerComplaints')} ({complaints.length})
            </button>
            <button
              type="button"
              onClick={() => setShowHeatmap((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                showHeatmap
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              {t('map.layerHeatmap')}
            </button>
            <button
              type="button"
              onClick={() => setShowDepartments((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                showDepartments
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Building2 className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
              {t('common.departments')} ({departments.length})
            </button>
            <button
              type="button"
              onClick={() => setShowFacilities((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                showFacilities
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Landmark className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              {t('map.layerFacilities')} ({facilities.length})
            </button>
            <button
              type="button"
              onClick={() => setShowLights((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                showLights
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
              {t('map.layerStreetlights')} ({lights.length})
            </button>
            <button
              type="button"
              onClick={() => setShowWards((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                showWards
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              {t('common.ward')}
            </button>
            <button
              type="button"
              onClick={() => setShowRoads((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                showRoads
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Hammer className="w-3.5 h-3.5 text-orange-600" />
              {t('modules.infrastructure')} ({roadProjects.length})
            </button>
            <button
              type="button"
              onClick={() => setShowWaste((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                showWaste
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5 text-emerald-600" />
              {t('map.layerWaste')} ({wasteHubs.length})
            </button>
            <button
              type="button"
              onClick={() => setShowEmergency((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                showEmergency
                  ? 'bg-rose-700 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              {t('map.layerEmergency')}
            </button>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {selectable ? (
              <span className="inline-flex items-center gap-1.5">
                <Crosshair className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                {t('map.pickHint')}
              </span>
            ) : (
              <span>{t('portal.mapKicker')} · {t('common.simulated')}</span>
            )}
          </div>
        </div>
      )}

      {loadError && (
        <div className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-md px-3 py-2">
          {loadError}
        </div>
      )}

      <div className={`${heightClass} w-full rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 relative bg-slate-100 dark:bg-slate-800`}>
        {loading && (
          <div className="absolute inset-0 z-10 bg-slate-50/80 dark:bg-slate-900/80 flex items-center justify-center text-sm text-slate-600 dark:text-slate-300">
            {t('map.loading')}
          </div>
        )}
        <APIProvider apiKey={apiKey} language={language} region="IN">
          <GoogleMap
            mapId="DEMO_MAP_ID"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            defaultCenter={selectedCoords ?? CITY_CENTER}
            defaultZoom={13}
            gestureHandling="greedy"
            disableDefaultUI={false}
            onClick={handleMapClick}
            className="w-full h-full"
          >
            <WardBoundariesOverlay enabled={showWards} />
            <ComplaintHeatmapOverlay complaints={complaints} enabled={showHeatmap} />

            {selectable && selectedCoords && (
              <AdvancedMarker position={selectedCoords} title="Selected Complaint Location">
                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-blue-700 text-white border-2 border-white shadow-md">
                  <Crosshair className="w-4 h-4" />
                </div>
              </AdvancedMarker>
            )}

            {showDepartments &&
              departments.map((d) => (
                <AdvancedMarker
                  key={`dept-${d.id}`}
                  position={{ lat: d.lat, lng: d.lng }}
                  title={d.name}
                  onClick={() => setSelected({ kind: 'department', data: d })}
                >
                  <div className="flex items-center justify-center w-8 h-8 rounded-md bg-[#0B192C] text-white border-2 border-white shadow-md cursor-pointer">
                    <Building2 className="w-4 h-4" />
                  </div>
                </AdvancedMarker>
              ))}

            {showFacilities &&
              facilities.map((f) => (
                <AdvancedMarker
                  key={`fac-${f.id}`}
                  position={{ lat: f.lat, lng: f.lng }}
                  title={f.name}
                  onClick={() => setSelected({ kind: 'facility', data: f })}
                >
                  <div className="flex items-center justify-center w-7 h-7 rounded-md bg-teal-700 text-white border-2 border-white shadow-md cursor-pointer">
                    <Landmark className="w-3.5 h-3.5" />
                  </div>
                </AdvancedMarker>
              ))}

            {showComplaints &&
              complaints.map((c) => {
                const isResolved = c.status === 'resolved' || c.status === 'closed';
                const isCritical = c.priority === 'critical' || c.priority === 'high';
                const bg = isResolved ? 'bg-emerald-700' : isCritical ? 'bg-red-700' : 'bg-amber-600';
                return (
                  <AdvancedMarker
                    key={`cmp-${c.id}`}
                    position={{ lat: c.lat, lng: c.lng }}
                    title={`${c.trackingId}: ${c.title}`}
                    onClick={() => setSelected({ kind: 'complaint', data: c })}
                  >
                    <div className={`flex items-center justify-center w-7 h-7 rounded-full ${bg} text-white border-2 border-white shadow-md cursor-pointer`}>
                      <MapPin className="w-3.5 h-3.5" />
                    </div>
                  </AdvancedMarker>
                );
              })}

            {showLights &&
              lights.map((l) => {
                const bg =
                  l.status === 'operational'
                    ? 'bg-emerald-600'
                    : l.status === 'faulty'
                      ? 'bg-red-600'
                      : 'bg-amber-600';
                return (
                  <AdvancedMarker
                    key={`light-${l.id}`}
                    position={{ lat: l.lat, lng: l.lng }}
                    title={`Pole ${l.poleCode}`}
                    onClick={() => setSelected({ kind: 'light', data: l })}
                  >
                    <div className={`flex items-center justify-center w-6 h-6 rounded-full ${bg} text-white border-2 border-white shadow cursor-pointer`}>
                      <Lightbulb className="w-3 h-3" />
                    </div>
                  </AdvancedMarker>
                );
              })}

            {showRoads &&
              roadProjects.map((r) => (
                <AdvancedMarker
                  key={`road-${r.id}`}
                  position={{ lat: r.lat, lng: r.lng }}
                  title={`${r.projectCode}: ${r.title}`}
                  onClick={() => setSelected({ kind: 'road', data: r })}
                >
                  <div className="flex items-center justify-center w-7 h-7 rounded-md bg-orange-600 text-white border-2 border-white shadow-md cursor-pointer">
                    <Hammer className="w-3.5 h-3.5" />
                  </div>
                </AdvancedMarker>
              ))}

            {showWaste &&
              wasteHubs.map((w) => (
                <AdvancedMarker
                  key={`waste-${w.id}`}
                  position={{ lat: w.lat, lng: w.lng }}
                  title={`${w.routeCode}: ${w.zoneName}`}
                  onClick={() => setSelected({ kind: 'waste', data: w })}
                >
                  <div className="flex items-center justify-center w-7 h-7 rounded-md bg-emerald-700 text-white border-2 border-white shadow-md cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" />
                  </div>
                </AdvancedMarker>
              ))}

            {showEmergency &&
              emergencyHubs.map((e) => (
                <AdvancedMarker
                  key={`emg-${e.id}`}
                  position={{ lat: e.lat, lng: e.lng }}
                  title={e.name}
                  onClick={() => setSelected({ kind: 'emergency', data: e })}
                >
                  <div className="flex items-center justify-center w-8 h-8 rounded-full bg-rose-700 text-white border-2 border-white shadow-md cursor-pointer">
                    <ShieldAlert className="w-4 h-4" />
                  </div>
                </AdvancedMarker>
              ))}

            {selected && (
              <InfoWindow
                position={{ lat: selected.data.lat, lng: selected.data.lng }}
                onCloseClick={() => setSelected(null)}
              >
                <div className="p-1 max-w-[240px] text-slate-900">
                  {selected.kind === 'department' && (
                    <>
                      <p className="text-[11px] font-medium text-blue-700">
                        {selected.data.code} · {selected.data.category}
                      </p>
                      <p className="text-sm font-semibold mt-0.5">{tDept(selected.data.name)}</p>
                      <p className="text-xs text-slate-600 mt-1">{selected.data.address}</p>
                      <p className="text-xs font-mono text-slate-500 mt-1">{selected.data.phone}</p>
                    </>
                  )}
                  {selected.kind === 'facility' && (
                    <>
                      <p className="text-[11px] font-medium text-teal-700">
                        {selected.data.facilityCode} · {humanizeLabel(selected.data.facilityType)}
                      </p>
                      <p className="text-sm font-semibold mt-0.5">{selected.data.name}</p>
                      <p className="text-xs text-slate-600 mt-1">{selected.data.address}</p>
                      <p className="text-xs text-slate-500 mt-1">
                        {selected.data.openingHours} · {selected.data.accessibility}
                      </p>
                    </>
                  )}
                  {selected.kind === 'complaint' && (
                    <>
                      <p className="text-[11px] font-mono text-slate-500">
                        {selected.data.trackingId} · {tPriority(selected.data.priority)}
                      </p>
                      <p className="text-sm font-semibold mt-0.5">{selected.data.title}</p>
                      <p className="text-xs text-slate-600 mt-1">
                        {tDept(selected.data.departmentName)} · {tWard(selected.data.ward)}
                      </p>
                      <p className="text-xs text-slate-700 mt-1 font-medium">
                        {t('common.status')}: {tStatus(selected.data.status)}
                      </p>
                    </>
                  )}
                  {selected.kind === 'light' && (
                    <>
                      <p className="text-[11px] font-mono text-slate-500">
                        {selected.data.poleCode} · {selected.data.type}
                      </p>
                      <p className="text-sm font-semibold mt-0.5">{selected.data.roadName}</p>
                      <p className="text-xs text-slate-600 mt-1">
                        {tWard(selected.data.ward)} · {selected.data.wattage}W · {tStatus(selected.data.status)}
                      </p>
                    </>
                  )}
                  {selected.kind === 'road' && (
                    <>
                      <p className="text-[11px] font-mono text-orange-700">
                        {selected.data.projectCode} · {humanizeLabel(selected.data.category)}
                      </p>
                      <p className="text-sm font-semibold mt-0.5">{selected.data.title}</p>
                      <p className="text-xs text-slate-600 mt-1">
                        {tWard(selected.data.ward)} · {selected.data.contractor}
                      </p>
                      <p className="text-xs font-medium text-slate-800 mt-1">
                        {selected.data.progressPercent}% ({tStatus(selected.data.status)})
                      </p>
                    </>
                  )}
                  {selected.kind === 'waste' && (
                    <>
                      <p className="text-[11px] font-mono text-emerald-700">
                        {selected.data.routeCode} · {selected.data.vehicleNumber}
                      </p>
                      <p className="text-sm font-semibold mt-0.5">{selected.data.zoneName}</p>
                      <p className="text-xs text-slate-600 mt-1">
                        {tWard(selected.data.ward)} · {selected.data.pickupWindow}
                      </p>
                      <p className="text-xs text-slate-700 mt-1">
                        {selected.data.driverName} · {selected.data.segregationCompliance}%
                      </p>
                    </>
                  )}
                  {selected.kind === 'emergency' && (
                    <>
                      <p className="text-[11px] font-mono text-rose-700">
                        {selected.data.code} · {t('common.simulated')}
                      </p>
                      <p className="text-sm font-semibold mt-0.5">{selected.data.name}</p>
                      <p className="text-xs text-slate-600 mt-1">{tWard(selected.data.ward)}</p>
                      <p className="text-xs font-semibold text-rose-800 mt-1">
                        {t('portal.footerDisclaimer')} {selected.data.phone}
                      </p>
                    </>
                  )}
                </div>
              </InfoWindow>
            )}
          </GoogleMap>
        </APIProvider>
      </div>
    </div>
  );
}

