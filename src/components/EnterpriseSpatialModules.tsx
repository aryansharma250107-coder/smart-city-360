import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Layers,
  Bus,
  AlertTriangle,
  ShieldAlert,
  MapPin,
  Plus,
  Car,
  ParkingSquare,
  Megaphone,
  Map as MapIcon,
  Info,
  Phone,
  Construction,
  Activity,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { authFetch, optionalAuthFetch } from '../lib/firebase.ts';
import { WARDS, humanizeLabel, statusColorClasses } from '../lib/roles.ts';
import { CityMap } from './CityMap.tsx';

interface SpatialCommonProps {
  isAuthenticated: boolean;
  onRequireSignIn: () => void;
  notify: (msg: string, isError?: boolean) => void;
  onNavigateModule?: (moduleId: string) => void;
}

// =======================================
// 1. DIGITAL TWIN (DEMONSTRATION MODE)
// =======================================
type TwinLayer = 'complaints' | 'projects' | 'facilities' | 'parking' | 'environment' | 'disasters' | 'buses';

interface TwinInspection {
  kind: string;
  title: string;
  subtitle: string;
  status: string;
  details: { label: string; value: string }[];
}

const WARD_GRID_POSITIONS: Record<string, { x: number; y: number; short: string }> = {
  'Ward 1 - Central': { x: 400, y: 215, short: 'W1 Central' },
  'Ward 2 - Riverfront': { x: 560, y: 255, short: 'W2 Riverfront' },
  'Ward 3 - Civic Plaza': { x: 465, y: 120, short: 'W3 Civic Plaza' },
  'Ward 4 - Northgate': { x: 265, y: 105, short: 'W4 Northgate' },
  'Ward 5 - Industrial Park': { x: 660, y: 145, short: 'W5 Industrial' },
  'Ward 6 - Greenbelt': { x: 185, y: 255, short: 'W6 Greenbelt' },
  'Ward 7 - Westend': { x: 255, y: 345, short: 'W7 Westend' },
  'Ward 8 - Harbor District': { x: 575, y: 355, short: 'W8 Harbor' },
};

function offsetPoint(ward: string, index: number, radius = 26) {
  const base = WARD_GRID_POSITIONS[ward] ?? { x: 400, y: 220 };
  const angle = (index * 1.9 + 0.4) % (Math.PI * 2);
  const r = radius * (0.65 + (index % 3) * 0.25);
  return {
    x: Math.max(40, Math.min(760, base.x + Math.cos(angle) * r)),
    y: Math.max(40, Math.min(400, base.y + Math.sin(angle) * r)),
  };
}

export function DigitalTwinModule({ notify, onNavigateModule }: Pick<SpatialCommonProps, 'notify' | 'onNavigateModule'>) {
  const [state, setState] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'schematic' | 'map'>('schematic');
  const [layers, setLayers] = useState<Record<TwinLayer, boolean>>({
    complaints: true,
    projects: true,
    facilities: true,
    parking: true,
    environment: false,
    disasters: true,
    buses: true,
  });
  const [selected, setSelected] = useState<TwinInspection | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/digital-twin/state');
      if (!res.ok) throw new Error('Failed to load twin snapshot');
      const data = await res.json();
      setState(data);
    } catch {
      notify('Unable to load Digital Twin data.', true);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleLayer = (key: TwinLayer) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const layerDefs: { key: TwinLayer; label: string; color: string; count: number }[] = [
    { key: 'complaints', label: 'Complaints', color: '#DC2626', count: state?.complaints?.length ?? 0 },
    { key: 'projects', label: 'Projects', color: '#1D4ED8', count: state?.projects?.length ?? 0 },
    { key: 'facilities', label: 'Facilities', color: '#059669', count: state?.facilities?.length ?? 0 },
    { key: 'parking', label: 'Smart Parking', color: '#7C3AED', count: state?.parking?.length ?? 0 },
    { key: 'environment', label: 'AQI Sensors (Sim)', color: '#0284C7', count: state?.environment?.length ?? 0 },
    { key: 'disasters', label: 'Risk / Disasters', color: '#EA580C', count: state?.disasters?.length ?? 0 },
    { key: 'buses', label: 'Bus Corridors', color: '#0F766E', count: state?.busCorridors?.length ?? 0 },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0B192C] dark:text-white font-display flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#1D4ED8] dark:text-blue-400" />
            Smart City Digital Twin
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Interactive spatial twin combining ward infrastructure, transit corridors, facilities, complaints, and risk layers
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('schematic')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                viewMode === 'schematic'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Twin Schematic
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                viewMode === 'map'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Live GIS Map
            </button>
          </div>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-950 dark:text-amber-200">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
        <div>
          <strong>Demonstration Mode (Hybrid Data):</strong>{' '}
          {state?.disclaimer ||
            'Roads, complaints, facilities, projects, and disaster layers reflect live database records; real-time IoT sensor streams, GPS fleet positions, and dynamic traffic telemetry are simulated for visualization.'}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 flex flex-wrap gap-2">
        {layerDefs.map((ld) => {
          const on = layers[ld.key];
          return (
            <button
              key={ld.key}
              type="button"
              onClick={() => toggleLayer(ld.key)}
              className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                on
                  ? 'border-slate-900 dark:border-blue-500 bg-slate-900 dark:bg-blue-600 text-white'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: ld.color }} />
              <span>{ld.label}</span>
              <span className="font-mono text-[10px] opacity-80">{ld.count}</span>
            </button>
          );
        })}
      </div>

      {viewMode === 'map' ? (
        <div className="space-y-2">
          <CityMap heightClass="h-[520px]" />
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Showing Google Maps Platform GIS layer with live ward boundaries, complaints, facilities, and heatmaps.
          </p>
        </div>
      ) : loading ? (
        <div className="p-12 text-center text-xs text-slate-500 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          Building spatial Digital Twin snapshot...
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 bg-[#0B192C] border border-slate-700 rounded-xl overflow-hidden shadow-inner">
            <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between text-[11px] text-slate-300">
              <span className="font-medium">SmartCity360 Municipal Spatial Grid (Click markers to inspect)</span>
              <span className="font-mono text-emerald-400">SIMULATED TWIN VIEW</span>
            </div>
            <svg viewBox="0 0 800 440" className="w-full h-auto block select-none" role="img" aria-label="Smart City Digital Twin schematic map">
              <defs>
                <pattern id="twin-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                  <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(148,163,184,0.12)" strokeWidth="1" />
                </pattern>
              </defs>
              <rect width="800" height="440" fill="url(#twin-grid)" />

              {/* Riverfront water band */}
              <path
                d="M 480 0 C 520 90, 610 175, 585 280 C 565 360, 625 410, 650 440"
                fill="none"
                stroke="#0369A1"
                strokeWidth="28"
                strokeOpacity="0.45"
                strokeLinecap="round"
              />

              {/* Primary road arteries */}
              <g stroke="#475569" strokeWidth="4" strokeOpacity="0.75">
                <line x1="120" y1="215" x2="720" y2="215" />
                <line x1="400" y1="45" x2="400" y2="410" />
                <line x1="185" y1="255" x2="560" y2="255" />
                <line x1="265" y1="105" x2="660" y2="145" />
                <line x1="255" y1="345" x2="575" y2="355" />
              </g>

              {/* Bus Corridor Overlay */}
              {layers.buses && (
                <g fill="none" stroke="#14B8A6" strokeWidth="3" strokeDasharray="8 6">
                  <path d="M 265 105 Q 350 180 400 215 T 575 355" />
                  <path d="M 185 255 Q 330 220 465 120 T 660 145" />
                </g>
              )}

              {/* Ward Zone Nodes */}
              {Object.entries(WARD_GRID_POSITIONS).map(([wardName, pos]) => (
                <g key={wardName}>
                  <circle cx={pos.x} cy={pos.y} r="44" fill="rgba(29,78,216,0.10)" stroke="rgba(148,163,184,0.3)" strokeDasharray="4 4" />
                  <text x={pos.x} y={pos.y + 56} textAnchor="middle" fill="#94A3B8" fontSize="10" fontWeight="600">
                    {pos.short}
                  </text>
                </g>
              ))}

              {/* Disasters / Risk Zones */}
              {layers.disasters &&
                (state?.disasters ?? []).map((d: any, idx: number) => {
                  const pt = offsetPoint(d.ward, idx + 2, 18);
                  return (
                    <g
                      key={`dis-${d.id}`}
                      className="cursor-pointer"
                      onClick={() =>
                        setSelected({
                          kind: 'Disaster Risk Zone (Simulated)',
                          title: d.title,
                          subtitle: `${d.incidentCode} · ${d.ward}`,
                          status: d.status,
                          details: [
                            { label: 'Type', value: humanizeLabel(d.incidentType) },
                            { label: 'Severity', value: humanizeLabel(d.severity) },
                            { label: 'Risk Zone', value: d.riskZone },
                            { label: 'Advisory', value: d.advisoryMessage || 'Monitoring active.' },
                          ],
                        })
                      }
                    >
                      <circle cx={pt.x} cy={pt.y} r="18" fill="rgba(234,88,12,0.28)" stroke="#FB923C" strokeWidth="1.5" />
                      <circle cx={pt.x} cy={pt.y} r="6" fill="#EA580C" />
                    </g>
                  );
                })}

              {/* Environment AQI nodes */}
              {layers.environment &&
                (state?.environment ?? []).slice(0, 12).map((e: any, idx: number) => {
                  const pt = offsetPoint(e.ward, idx + 4, 34);
                  return (
                    <g
                      key={`env-${e.id}`}
                      className="cursor-pointer"
                      onClick={() =>
                        setSelected({
                          kind: 'Environment Sensor (Simulated)',
                          title: `${e.ward} Air Monitor`,
                          subtitle: e.stationName || 'Municipal AQI Node',
                          status: e.aqi <= 100 ? 'nominal' : 'warning',
                          details: [
                            { label: 'AQI', value: String(e.aqi) },
                            { label: 'PM2.5', value: `${e.pm25} µg/m³` },
                            { label: 'Noise', value: `${e.noiseDb} dB` },
                            { label: 'Water pH', value: String(e.waterPh ?? '7.1') },
                          ],
                        })
                      }
                    >
                      <rect x={pt.x - 5} y={pt.y - 5} width="10" height="10" rx="2" fill="#0284C7" stroke="#E0F2FE" strokeWidth="1" />
                    </g>
                  );
                })}

              {/* Public Facilities */}
              {layers.facilities &&
                (state?.facilities ?? []).slice(0, 18).map((f: any, idx: number) => {
                  const pt = offsetPoint(f.ward, idx + 1, 32);
                  return (
                    <circle
                      key={`fac-${f.id}`}
                      cx={pt.x}
                      cy={pt.y}
                      r="5"
                      fill="#059669"
                      stroke="#D1FAE5"
                      strokeWidth="1.2"
                      className="cursor-pointer"
                      onClick={() =>
                        setSelected({
                          kind: 'Public Facility',
                          title: f.name,
                          subtitle: `${humanizeLabel(f.facilityType)} · ${f.ward}`,
                          status: f.status || 'open',
                          details: [
                            { label: 'Address', value: f.address },
                            { label: 'Hours', value: f.openHours || '08:00 – 20:00' },
                            { label: 'Contact', value: f.contactPhone || 'Municipal desk' },
                          ],
                        })
                      }
                    />
                  );
                })}

              {/* Parking Zones */}
              {layers.parking &&
                (state?.parking ?? []).map((p: any, idx: number) => {
                  const pt = offsetPoint(p.ward, idx + 5, 22);
                  return (
                    <rect
                      key={`park-${p.id}`}
                      x={pt.x - 4.5}
                      y={pt.y - 4.5}
                      width="9"
                      height="9"
                      fill="#7C3AED"
                      stroke="#EDE9FE"
                      strokeWidth="1"
                      className="cursor-pointer"
                      onClick={() =>
                        setSelected({
                          kind: 'Smart Parking Hub',
                          title: p.name,
                          subtitle: `${p.zoneCode} · ${p.ward}`,
                          status: p.occupiedSlots >= p.totalSlots * 0.9 ? 'high' : 'open',
                          details: [
                            { label: 'Occupancy', value: `${p.occupiedSlots} / ${p.totalSlots}` },
                            { label: 'Available', value: String(Math.max(0, p.totalSlots - p.occupiedSlots)) },
                            { label: 'Rate', value: `$${p.hourlyRate}/hr` },
                          ],
                        })
                      }
                    />
                  );
                })}

              {/* Infrastructure Projects */}
              {layers.projects &&
                (state?.projects ?? []).map((pr: any, idx: number) => {
                  const pt = offsetPoint(pr.ward, idx + 3, 28);
                  return (
                    <polygon
                      key={`proj-${pr.id}`}
                      points={`${pt.x},${pt.y - 6} ${pt.x + 6},${pt.y + 5} ${pt.x - 6},${pt.y + 5}`}
                      fill="#3B82F6"
                      stroke="#DBEAFE"
                      strokeWidth="1"
                      className="cursor-pointer"
                      onClick={() =>
                        setSelected({
                          kind: 'Infrastructure Project',
                          title: pr.title,
                          subtitle: `${pr.projectCode} · ${pr.ward}`,
                          status: pr.status,
                          details: [
                            { label: 'Progress', value: `${pr.progressPercent}%` },
                            { label: 'Contractor', value: pr.contractor || 'Municipal Dept' },
                            { label: 'Target', value: pr.expectedCompletion || '2026' },
                          ],
                        })
                      }
                    />
                  );
                })}

              {/* Active Complaints */}
              {layers.complaints &&
                (state?.complaints ?? []).slice(0, 24).map((c: any, idx: number) => {
                  const pt = offsetPoint(c.ward, idx, 24);
                  return (
                    <circle
                      key={`cmp-${c.id}`}
                      cx={pt.x}
                      cy={pt.y}
                      r={c.priority === 'critical' ? 6 : 4.5}
                      fill="#DC2626"
                      stroke="#FEE2E2"
                      strokeWidth="1.2"
                      className="cursor-pointer"
                      onClick={() =>
                        setSelected({
                          kind: 'Citizen Complaint',
                          title: c.title,
                          subtitle: `${c.trackingId} · ${c.ward}`,
                          status: c.status,
                          details: [
                            { label: 'Priority', value: humanizeLabel(c.priority) },
                            { label: 'Status', value: humanizeLabel(c.status) },
                            { label: 'Coordinates', value: `${Number(c.lat).toFixed(4)}, ${Number(c.lng).toFixed(4)}` },
                          ],
                        })
                      }
                    />
                  );
                })}
            </svg>
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
                Spatial Inspector
              </h3>
              {selected ? (
                <div className="space-y-3">
                  <div>
                    <p className="text-[11px] font-medium text-blue-700 dark:text-blue-400">{selected.kind}</p>
                    <p className="text-base font-bold text-slate-900 dark:text-white mt-0.5">{selected.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{selected.subtitle}</p>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800">
                    {selected.details.map((d) => (
                      <div key={d.label} className="py-2 flex items-start justify-between gap-3 text-xs">
                        <span className="text-slate-500 dark:text-slate-400">{d.label}</span>
                        <span className="font-medium text-slate-900 dark:text-white text-right">{d.value}</span>
                      </div>
                    ))}
                  </div>
                  <p className={`text-xs font-semibold ${statusColorClasses(selected.status)}`}>
                    Status: {humanizeLabel(selected.status)}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Select any complaint dot, project triangle, parking square, facility node, or orange risk zone on the Digital Twin grid to inspect details.
                </p>
              )}
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2.5">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white">Simulated Live Telemetry Snapshot</h3>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Bus Corridors</p>
                  <p className="font-mono font-bold text-slate-900 dark:text-white mt-0.5">{state?.busCorridors?.length ?? 0} Active</p>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Risk Zones</p>
                  <p className="font-mono font-bold text-amber-700 dark:text-amber-400 mt-0.5">{state?.disasters?.length ?? 0} Logged</p>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Public Facilities</p>
                  <p className="font-mono font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">{state?.facilities?.length ?? 0} Mapped</p>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Complaints</p>
                  <p className="font-mono font-bold text-red-700 dark:text-red-400 mt-0.5">{state?.complaints?.length ?? 0} Plotted</p>
                </div>
              </div>
              {onNavigateModule && (
                <button
                  type="button"
                  onClick={() => onNavigateModule('city_map')}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1D4ED8] dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 rounded-lg"
                >
                  <MapIcon className="w-3.5 h-3.5" /> Open Full GIS Map
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// =======================================
// 2. PUBLIC TRANSPORT & ROAD CLOSURES
// =======================================
export function PublicTransportModule({
  isAuthenticated,
  onRequireSignIn,
  notify,
  onNavigateModule,
}: SpatialCommonProps) {
  const [routes, setRoutes] = useState<any[]>([]);
  const [closures, setClosures] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showRouteForm, setShowRouteForm] = useState(false);
  const [showClosureForm, setShowClosureForm] = useState(false);

  const [routeForm, setRouteForm] = useState({
    routeCode: '',
    name: '',
    origin: '',
    destination: '',
    frequencyMinutes: 12,
    stopsText: '',
    electricBuses: 6,
    operatingHours: '05:30 – 22:30',
    fareRange: '$0.50 – $2.00',
  });

  const [closureForm, setClosureForm] = useState({
    roadName: '',
    ward: WARDS[0],
    reason: '',
    diversionNote: '',
    severity: 'medium' as 'low' | 'medium' | 'high',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [rRes, cRes] = await Promise.all([
        fetch('/api/transit/bus-routes'),
        fetch('/api/transit/road-closures'),
      ]);
      const rJson = await rRes.json();
      const cJson = await cRes.json();
      setRoutes(rJson.routes ?? []);
      setClosures(cJson.closures ?? []);
    } catch {
      notify('Unable to load public transport schedule.', true);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAddRoute = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return onRequireSignIn();
    const stops = routeForm.stopsText
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);
    if (stops.length < 2) {
      notify('Enter at least 2 comma-separated bus stops.', true);
      return;
    }
    const res = await authFetch('/api/transit/bus-routes', {
      method: 'POST',
      body: JSON.stringify({
        routeCode: routeForm.routeCode,
        name: routeForm.name,
        origin: routeForm.origin,
        destination: routeForm.destination,
        frequencyMinutes: Number(routeForm.frequencyMinutes),
        stops,
        electricBuses: Number(routeForm.electricBuses),
        operatingHours: routeForm.operatingHours,
        fareRange: routeForm.fareRange,
      }),
    });
    if (res.ok) {
      notify('Bus route added to public transit network.');
      setShowRouteForm(false);
      setRouteForm({ ...routeForm, routeCode: '', name: '', origin: '', destination: '', stopsText: '' });
      load();
    } else {
      const d = await res.json();
      notify(d.error || 'Could not add bus route.', true);
    }
  };

  const handleAddClosure = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return onRequireSignIn();
    const res = await authFetch('/api/transit/road-closures', {
      method: 'POST',
      body: JSON.stringify(closureForm),
    });
    if (res.ok) {
      notify('Road closure and diversion published.');
      setShowClosureForm(false);
      setClosureForm({ ...closureForm, roadName: '', reason: '', diversionNote: '' });
      load();
    } else {
      const d = await res.json();
      notify(d.error || 'Could not publish closure.', true);
    }
  };

  const totalEVs = routes.reduce((s, r) => s + Number(r.electricBuses || 0), 0);
  const totalStops = routes.reduce((s, r) => s + (Array.isArray(r.stops) ? r.stops.length : 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0B192C] dark:text-white font-display flex items-center gap-2">
            <Bus className="w-5 h-5 text-[#1D4ED8] dark:text-blue-400" />
            Public Transport &amp; Road Closures
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Municipal bus corridors, stop chains, EV fleet allocation, and active traffic diversion notices
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onNavigateModule && (
            <>
              <button
                type="button"
                onClick={() => onNavigateModule('traffic')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Car className="w-3.5 h-3.5" /> Traffic Incidents
              </button>
              <button
                type="button"
                onClick={() => onNavigateModule('parking')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <ParkingSquare className="w-3.5 h-3.5" /> Smart Parking
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setShowClosureForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 rounded-lg"
          >
            <Construction className="w-3.5 h-3.5" /> Add Closure
          </button>
          <button
            type="button"
            onClick={() => setShowRouteForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF]"
          >
            <Plus className="w-3.5 h-3.5" /> Add Route
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Active Bus Routes</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0B192C] dark:text-white mt-1">{routes.length}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Transit Stops</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#1D4ED8] dark:text-blue-400 mt-1">{totalStops}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Electric Buses</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">{totalEVs}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Road Closures</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400 mt-1">{closures.length}</p>
        </div>
      </div>

      {showRouteForm && (
        <form onSubmit={handleAddRoute} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid sm:grid-cols-3 gap-3">
          <input required placeholder="Route Code (BR-404)" value={routeForm.routeCode} onChange={(e) => setRouteForm({ ...routeForm, routeCode: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <input required placeholder="Corridor Name" value={routeForm.name} onChange={(e) => setRouteForm({ ...routeForm, name: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <input required type="number" min={3} placeholder="Frequency (min)" value={routeForm.frequencyMinutes} onChange={(e) => setRouteForm({ ...routeForm, frequencyMinutes: Number(e.target.value) })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <input required placeholder="Origin Terminal" value={routeForm.origin} onChange={(e) => setRouteForm({ ...routeForm, origin: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <input required placeholder="Destination Terminal" value={routeForm.destination} onChange={(e) => setRouteForm({ ...routeForm, destination: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <input required type="number" min={0} placeholder="Electric Buses" value={routeForm.electricBuses} onChange={(e) => setRouteForm({ ...routeForm, electricBuses: Number(e.target.value) })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <input required placeholder="Stops (comma-separated, e.g. Central Station, Civic Plaza, Harbor)" value={routeForm.stopsText} onChange={(e) => setRouteForm({ ...routeForm, stopsText: e.target.value })} className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <input required placeholder="Fare Range ($0.50 – $2.00)" value={routeForm.fareRange} onChange={(e) => setRouteForm({ ...routeForm, fareRange: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <div className="sm:col-span-3 flex justify-end gap-2">
            <button type="button" onClick={() => setShowRouteForm(false)} className="px-3 py-1.5 text-xs text-slate-500">Cancel</button>
            <button type="submit" className="px-4 py-1.5 text-xs font-semibold bg-[#0B192C] dark:bg-blue-600 text-white rounded-lg">Save Route</button>
          </div>
        </form>
      )}

      {showClosureForm && (
        <form onSubmit={handleAddClosure} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid sm:grid-cols-3 gap-3">
          <input required placeholder="Road / Junction Name" value={closureForm.roadName} onChange={(e) => setClosureForm({ ...closureForm, roadName: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <select value={closureForm.ward} onChange={(e) => setClosureForm({ ...closureForm, ward: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
            {WARDS.map((w) => <option key={w} value={w}>{w}</option>)}
          </select>
          <select value={closureForm.severity} onChange={(e) => setClosureForm({ ...closureForm, severity: e.target.value as 'low' | 'medium' | 'high' })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
            <option value="low">Low Impact</option>
            <option value="medium">Medium Impact</option>
            <option value="high">High Impact</option>
          </select>
          <input required placeholder="Closure Reason" value={closureForm.reason} onChange={(e) => setClosureForm({ ...closureForm, reason: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <input required placeholder="Recommended Diversion Route" value={closureForm.diversionNote} onChange={(e) => setClosureForm({ ...closureForm, diversionNote: e.target.value })} className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <input required type="date" value={closureForm.startDate} onChange={(e) => setClosureForm({ ...closureForm, startDate: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <input required type="date" value={closureForm.endDate} onChange={(e) => setClosureForm({ ...closureForm, endDate: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <div className="flex items-center justify-end gap-2">
            <button type="button" onClick={() => setShowClosureForm(false)} className="px-3 py-1.5 text-xs text-slate-500">Cancel</button>
            <button type="submit" className="px-4 py-1.5 text-xs font-semibold bg-[#0B192C] dark:bg-blue-600 text-white rounded-lg">Publish Notice</button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="p-8 text-center text-xs text-slate-500 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">Loading public transport network...</div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Municipal Bus Routes &amp; Stops</h3>
            {routes.map((r) => (
              <div key={r.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-mono font-semibold text-[#1D4ED8] dark:text-blue-400">{r.routeCode} · Every {r.frequencyMinutes} min</p>
                    <h4 className="text-base font-semibold text-slate-900 dark:text-white">{r.name}</h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{r.origin} → {r.destination}</p>
                  </div>
                  <div className="text-right text-xs text-slate-600 dark:text-slate-300">
                    <p className="font-semibold text-emerald-700 dark:text-emerald-400">{r.electricBuses} EV buses</p>
                    <p>{r.operatingHours} · {r.fareRange}</p>
                  </div>
                </div>
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">Stop Sequence</p>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {(r.stops ?? []).join('  →  ')}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Active Road Closures &amp; Diversions</h3>
            {closures.length === 0 ? (
              <div className="p-6 text-xs text-slate-500 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
                No active road closures reported.
              </div>
            ) : (
              closures.map((c) => (
                <div key={c.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">{c.closureCode} · {c.ward}</p>
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{c.roadName}</h4>
                    </div>
                    <span className={`text-xs font-semibold ${statusColorClasses(c.severity)}`}>
                      {humanizeLabel(c.severity)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{c.reason}</p>
                  <p className="text-xs text-blue-800 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 rounded-md px-2.5 py-1.5">
                    <strong>Diversion:</strong> {c.diversionNote}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                    {c.startDate} → {c.endDate}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// =======================================
// 3. DISASTER MANAGEMENT (SIMULATED READINESS)
// =======================================
export function DisasterManagementModule({
  isAuthenticated,
  onRequireSignIn,
  notify,
  onNavigateModule,
}: SpatialCommonProps) {
  const [incidents, setIncidents] = useState<any[]>([]);
  const [resources, setResources] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showIncidentForm, setShowIncidentForm] = useState(false);
  const [showResourceForm, setShowResourceForm] = useState(false);

  const [incForm, setIncForm] = useState({
    incidentType: 'flood' as 'flood' | 'fire' | 'cyclone' | 'heatwave' | 'structural',
    title: '',
    description: '',
    severity: 'high' as 'low' | 'medium' | 'high' | 'severe',
    riskZone: '',
    ward: WARDS[0],
    advisoryMessage: '',
    reporterName: '',
  });

  const [resForm, setResForm] = useState({
    name: '',
    resourceType: 'shelter' as 'shelter' | 'medical_camp' | 'water_tanker' | 'rescue_boat' | 'generator',
    ward: WARDS[0],
    address: '',
    capacity: 250,
    contactPhone: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [iRes, rRes] = await Promise.all([
        fetch('/api/disaster/incidents'),
        fetch('/api/disaster/resources'),
      ]);
      const iJson = await iRes.json();
      const rJson = await rRes.json();
      setIncidents(iJson.incidents ?? []);
      setResources(rJson.resources ?? []);
    } catch {
      notify('Unable to load disaster preparedness records.', true);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const submitIncident = async (e: FormEvent) => {
    e.preventDefault();
    const res = await optionalAuthFetch('/api/disaster/incidents', {
      method: 'POST',
      body: JSON.stringify(incForm),
    });
    if (res.ok) {
      notify('Simulated disaster incident logged for coordination review.');
      setShowIncidentForm(false);
      setIncForm({ ...incForm, title: '', description: '', riskZone: '', advisoryMessage: '', reporterName: '' });
      load();
    } else {
      const d = await res.json();
      notify(d.error || 'Could not log incident.', true);
    }
  };

  const updateIncidentStatus = async (id: number, status: 'active' | 'monitoring' | 'contained' | 'resolved') => {
    if (!isAuthenticated) return onRequireSignIn();
    const res = await authFetch(`/api/disaster/incidents/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      notify(`Incident status updated to ${humanizeLabel(status)}.`);
      load();
    } else {
      notify('Could not update status.', true);
    }
  };

  const submitResource = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return onRequireSignIn();
    const res = await authFetch('/api/disaster/resources', {
      method: 'POST',
      body: JSON.stringify({ ...resForm, capacity: Number(resForm.capacity) }),
    });
    if (res.ok) {
      notify('Emergency preparedness resource registered.');
      setShowResourceForm(false);
      setResForm({ ...resForm, name: '', address: '', contactPhone: '' });
      load();
    } else {
      const d = await res.json();
      notify(d.error || 'Could not register resource.', true);
    }
  };

  const activeCount = incidents.filter((i) => i.status !== 'resolved').length;
  const totalCapacity = resources.reduce((s, r) => s + Number(r.capacity || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0B192C] dark:text-white font-display flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-red-700 dark:text-red-400" />
            Disaster Preparedness &amp; Risk Coordination
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Flood, fire, cyclone, and heatwave incident logging, risk-zone tracking, and emergency resource directory
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onNavigateModule && (
            <button
              type="button"
              onClick={() => onNavigateModule('announcements')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 rounded-lg"
            >
              <Megaphone className="w-3.5 h-3.5" /> Public Alerts
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowResourceForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 rounded-lg"
          >
            <Plus className="w-3.5 h-3.5" /> Add Resource
          </button>
          <button
            type="button"
            onClick={() => setShowIncidentForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-red-700 text-white rounded-lg hover:bg-red-800"
          >
            <AlertTriangle className="w-3.5 h-3.5" /> Report Incident
          </button>
        </div>
      </div>

      <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-950 dark:text-red-200">
        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-700 dark:text-red-400" />
        <div>
          <strong>Simulated Emergency Coordination Only:</strong> This module does NOT dispatch real fire, flood, medical, or police responders. For life-safety emergencies, contact local official emergency services immediately.
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Active / Monitoring</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-red-700 dark:text-red-400 mt-1">{activeCount}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Logged Logs</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0B192C] dark:text-white mt-1">{incidents.length}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Emergency Resources</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">{resources.length}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Combined Capacity</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#1D4ED8] dark:text-blue-400 mt-1">{totalCapacity.toLocaleString()}</p>
        </div>
      </div>

      {showIncidentForm && (
        <form onSubmit={submitIncident} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid sm:grid-cols-3 gap-3">
          <select value={incForm.incidentType} onChange={(e) => setIncForm({ ...incForm, incidentType: e.target.value as any })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
            <option value="flood">Flood / Waterlogging</option>
            <option value="fire">Fire Hazard</option>
            <option value="cyclone">Cyclone / Storm</option>
            <option value="heatwave">Heatwave Advisory</option>
            <option value="structural">Structural Risk</option>
          </select>
          <select value={incForm.severity} onChange={(e) => setIncForm({ ...incForm, severity: e.target.value as any })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="severe">Severe</option>
          </select>
          <select value={incForm.ward} onChange={(e) => setIncForm({ ...incForm, ward: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
            {WARDS.map((w) => <option key={w} value={w}>{w}</option>)}
          </select>
          <input required placeholder="Incident Title" value={incForm.title} onChange={(e) => setIncForm({ ...incForm, title: e.target.value })} className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <input required placeholder="Risk Zone / Landmark" value={incForm.riskZone} onChange={(e) => setIncForm({ ...incForm, riskZone: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <textarea required rows={2} placeholder="Describe situation & immediate hazards..." value={incForm.description} onChange={(e) => setIncForm({ ...incForm, description: e.target.value })} className="sm:col-span-3 px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <input placeholder="Public Advisory Note (optional)" value={incForm.advisoryMessage} onChange={(e) => setIncForm({ ...incForm, advisoryMessage: e.target.value })} className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <input required placeholder="Reporter Name" value={incForm.reporterName} onChange={(e) => setIncForm({ ...incForm, reporterName: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <div className="sm:col-span-3 flex justify-end gap-2">
            <button type="button" onClick={() => setShowIncidentForm(false)} className="px-3 py-1.5 text-xs text-slate-500">Cancel</button>
            <button type="submit" className="px-4 py-1.5 text-xs font-semibold bg-red-700 text-white rounded-lg">Submit Simulated Log</button>
          </div>
        </form>
      )}

      {showResourceForm && (
        <form onSubmit={submitResource} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid sm:grid-cols-3 gap-3">
          <input required placeholder="Resource / Shelter Name" value={resForm.name} onChange={(e) => setResForm({ ...resForm, name: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <select value={resForm.resourceType} onChange={(e) => setResForm({ ...resForm, resourceType: e.target.value as any })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
            <option value="shelter">Relief Shelter</option>
            <option value="medical_camp">Medical Camp</option>
            <option value="water_tanker">Water Tanker</option>
            <option value="rescue_boat">Rescue Boat</option>
            <option value="generator">Emergency Generator</option>
          </select>
          <select value={resForm.ward} onChange={(e) => setResForm({ ...resForm, ward: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
            {WARDS.map((w) => <option key={w} value={w}>{w}</option>)}
          </select>
          <input required placeholder="Address / Staging Location" value={resForm.address} onChange={(e) => setResForm({ ...resForm, address: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <input required type="number" min={1} placeholder="Capacity" value={resForm.capacity} onChange={(e) => setResForm({ ...resForm, capacity: Number(e.target.value) })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <input required placeholder="Contact Phone" value={resForm.contactPhone} onChange={(e) => setResForm({ ...resForm, contactPhone: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <div className="sm:col-span-3 flex justify-end gap-2">
            <button type="button" onClick={() => setShowResourceForm(false)} className="px-3 py-1.5 text-xs text-slate-500">Cancel</button>
            <button type="submit" className="px-4 py-1.5 text-xs font-semibold bg-[#0B192C] dark:bg-blue-600 text-white rounded-lg">Save Resource</button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="p-8 text-center text-xs text-slate-500 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">Loading disaster coordination desk...</div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Simulated Disaster Incident Log</h3>
            {incidents.map((inc) => (
              <div key={inc.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {inc.incidentCode} · {humanizeLabel(inc.incidentType)} · {inc.ward}
                    </p>
                    <h4 className="text-base font-semibold text-slate-900 dark:text-white mt-0.5">{inc.title}</h4>
                  </div>
                  <div className="text-right">
                    <p className={`text-xs font-semibold ${statusColorClasses(inc.severity)}`}>{humanizeLabel(inc.severity)}</p>
                    <p className={`text-[11px] font-medium ${statusColorClasses(inc.status)}`}>{humanizeLabel(inc.status)}</p>
                  </div>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{inc.description}</p>
                {inc.advisoryMessage && (
                  <p className="text-xs text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-md px-3 py-2">
                    <strong>Advisory:</strong> {inc.advisoryMessage}
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3" /> Risk Zone: {inc.riskZone} · Reporter: {inc.reporterName}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {(['monitoring', 'contained', 'resolved'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={inc.status === st}
                        onClick={() => updateIncidentStatus(inc.id, st)}
                        className="px-2.5 py-1 text-[11px] font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
                      >
                        {humanizeLabel(st)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Emergency Resource Directory</h3>
            <div className="space-y-3">
              {resources.map((res) => (
                <div key={res.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-mono text-blue-700 dark:text-blue-400">{res.resourceCode} · {humanizeLabel(res.resourceType)}</p>
                    <span className={`text-[11px] font-semibold inline-flex items-center gap-1 ${statusColorClasses(res.status)}`}>
                      <CheckCircle2 className="w-3 h-3" /> {humanizeLabel(res.status)}
                    </span>
                  </div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{res.name}</h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{res.ward} · {res.address}</p>
                  <div className="flex items-center justify-between pt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Capacity: <strong className="font-mono text-slate-800 dark:text-slate-200">{res.capacity}</strong></span>
                    <span className="inline-flex items-center gap-1 font-mono"><Phone className="w-3 h-3" /> {res.contactPhone}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
