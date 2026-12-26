import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Award,
  Building2,
  Car,
  CheckCircle2,
  ClipboardList,
  Copy,
  Database,
  Download,
  ExternalLink,
  FileText,
  Landmark,
  MapPin,
  Plus,
  QrCode,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  Wind,
  Zap,
} from 'lucide-react';
import QRCode from 'qrcode';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { WARDS, formatCurrency, humanizeLabel, statusColorClasses } from '../lib/roles.ts';
import { exportRowsToCsv, exportRowsToExcel, exportTableToPdf } from '../lib/exportUtils.ts';
import { CityMap } from './CityMap.tsx';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

type AuthFetch = (url: string, init?: RequestInit) => Promise<Response>;

// =====================================
// 1. SMART PARKING MODULE
// =====================================
interface ParkingZone {
  id: number;
  zoneCode: string;
  name: string;
  ward: string;
  address: string;
  totalSlots: number;
  occupiedSlots: number;
  evSlots: number;
  evAvailable: number;
  hourlyRate: number;
  status: string;
}

export function ParkingModule({ authFetch, isStaff }: { authFetch: AuthFetch; isStaff: boolean }) {
  const [zones, setZones] = useState<ParkingZone[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/operations/parking');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load parking hubs.');
      setZones(json.zones ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load parking data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const adjustSlots = async (zone: ParkingZone, delta: number) => {
    setBusyId(zone.id);
    try {
      const next = Math.max(0, Math.min(zone.totalSlots, zone.occupiedSlots + delta));
      const res = await authFetch(`/api/operations/parking/${zone.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ occupiedSlots: next }),
      });
      if (!res.ok) {
        const j = await res.json();
        throw new Error(j.error || 'Update failed.');
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in as staff to adjust occupancy.');
    } finally {
      setBusyId(null);
    }
  };

  const totalSlots = zones.reduce((s, z) => s + z.totalSlots, 0);
  const totalOccupied = zones.reduce((s, z) => s + z.occupiedSlots, 0);
  const totalEvOpen = zones.reduce((s, z) => s + z.evAvailable, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white">Smart Parking Management</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Live municipal parking bay utilization, EV charging availability, and operator occupancy controls.
          </p>
        </div>
        <div className="flex items-center gap-6 text-right">
          <div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Open Bays</p>
            <p className="text-lg font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {Math.max(0, totalSlots - totalOccupied)} / {totalSlots}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">EV Chargers Free</p>
            <p className="text-lg font-semibold text-blue-700 dark:text-blue-400 tabular-nums">{totalEvOpen}</p>
          </div>
        </div>
      </div>

      {error && (
        <div className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-4 py-2.5">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">Loading parking zones...</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {zones.map((z) => {
            const pct = z.totalSlots > 0 ? Math.round((z.occupiedSlots / z.totalSlots) * 100) : 0;
            const free = Math.max(0, z.totalSlots - z.occupiedSlots);
            const barColor = pct >= 90 ? 'bg-red-600' : pct >= 70 ? 'bg-amber-500' : 'bg-emerald-600';
            return (
              <div
                key={z.id}
                className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">{z.zoneCode} · {z.ward}</p>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">{z.name}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{z.address}</p>
                  </div>
                  <Car className="w-5 h-5 text-slate-400 shrink-0" />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                      {free} open · {pct}% occupied
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums">${z.hourlyRate.toFixed(2)}/hr</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className={`h-full ${barColor} rounded-full transition-all`} style={{ width: `${pct}%` }} />
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="inline-flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    EV: {z.evAvailable}/{z.evSlots} free
                  </span>
                  <span className="font-medium">{humanizeLabel(z.status)}</span>
                </div>

                {isStaff && (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busyId === z.id}
                      onClick={() => adjustSlots(z, -5)}
                      className="flex-1 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
                    >
                      -5 Occupied
                    </button>
                    <button
                      type="button"
                      disabled={busyId === z.id}
                      onClick={() => adjustSlots(z, 5)}
                      className="flex-1 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
                    >
                      +5 Occupied
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// =====================================
// 2. ENVIRONMENTAL MONITORING MODULE
// =====================================
interface EnvReading {
  id: number;
  ward: string;
  stationName: string;
  aqi: number;
  pm25: number;
  pm10: number;
  noiseDb: number;
  temperatureC: number;
  humidityPct: number;
  co2Ppm: number;
  airStatus: string;
  recordedAt: string;
}

export function EnvironmentModule({
  authFetch,
  isStaff,
  onQuickReport,
}: {
  authFetch: AuthFetch;
  isStaff: boolean;
  onQuickReport?: () => void;
}) {
  const [readings, setReadings] = useState<EnvReading[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    ward: WARDS[0],
    stationName: '',
    aqi: 65,
    pm25: 19,
    pm10: 42,
    noiseDb: 58,
    temperatureC: 27,
    humidityPct: 55,
    co2Ppm: 425,
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/operations/environment');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load environment data.');
      setReadings(json.readings ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch sensor readings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await authFetch('/api/operations/environment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to log reading.');
      setShowForm(false);
      setForm({ ...form, stationName: '' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in to log readings.');
    }
  };

  const chartData = {
    labels: readings.slice(0, 10).map((r) => r.ward.replace(/Ward \d+ - /, '')),
    datasets: [
      {
        label: 'AQI Index',
        data: readings.slice(0, 10).map((r) => r.aqi),
        backgroundColor: readings.slice(0, 10).map((r) =>
          r.aqi <= 50 ? '#059669' : r.aqi <= 100 ? '#d97706' : '#dc2626',
        ),
        borderRadius: 4,
      },
      {
        label: 'PM2.5 (µg/m³)',
        data: readings.slice(0, 10).map((r) => r.pm25),
        backgroundColor: '#1d4ed8',
        borderRadius: 4,
      },
    ],
  };

  const avgAqi = readings.length > 0 ? Math.round(readings.reduce((s, r) => s + r.aqi, 0) / readings.length) : 0;
  const avgNoise = readings.length > 0 ? (readings.reduce((s, r) => s + r.noiseDb, 0) / readings.length).toFixed(1) : '0';
  const avgTemp = readings.length > 0 ? (readings.reduce((s, r) => s + r.temperatureC, 0) / readings.length).toFixed(1) : '0';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white">Environmental Monitoring Dashboard</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Air quality (AQI, PM2.5, PM10), ambient noise, CO₂, temperature, and humidity readings across city wards.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onQuickReport && (
            <button
              type="button"
              onClick={onQuickReport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 text-xs font-medium whitespace-nowrap hover:bg-amber-100"
            >
              Report Pollution / Leak / Outage
            </button>
          )}
          {isStaff && (
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B192C] dark:bg-blue-600 text-white text-xs font-medium whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Log Sensor Reading
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-4 py-2.5">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Citywide Average AQI</span>
            <Wind className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-2xl font-semibold text-slate-900 dark:text-white tabular-nums mt-2">{avgAqi}</p>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">Average Ambient Noise</p>
          <p className="text-2xl font-semibold text-slate-900 dark:text-white tabular-nums mt-2">{avgNoise} dB</p>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">Average Temperature</p>
          <p className="text-2xl font-semibold text-slate-900 dark:text-white tabular-nums mt-2">{avgTemp} °C</p>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleAdd}
          className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
        >
          <select
            value={form.ward}
            onChange={(e) => setForm({ ...form, ward: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
          >
            {WARDS.map((w) => (
              <option key={w} value={w}>{w}</option>
            ))}
          </select>
          <input
            required
            placeholder="Station name"
            value={form.stationName}
            onChange={(e) => setForm({ ...form, stationName: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
          />
          <input
            type="number"
            min={0}
            max={500}
            placeholder="AQI"
            value={form.aqi}
            onChange={(e) => setForm({ ...form, aqi: Number(e.target.value) })}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
          />
          <input
            type="number"
            step="0.1"
            placeholder="PM2.5"
            value={form.pm25}
            onChange={(e) => setForm({ ...form, pm25: Number(e.target.value) })}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
          />
          <input
            type="number"
            step="0.1"
            placeholder="PM10"
            value={form.pm10}
            onChange={(e) => setForm({ ...form, pm10: Number(e.target.value) })}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
          />
          <input
            type="number"
            step="0.1"
            placeholder="Noise dB"
            value={form.noiseDb}
            onChange={(e) => setForm({ ...form, noiseDb: Number(e.target.value) })}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
          />
          <input
            type="number"
            placeholder="CO₂ ppm"
            value={form.co2Ppm}
            onChange={(e) => setForm({ ...form, co2Ppm: Number(e.target.value) })}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-medium"
          >
            Save Reading
          </button>
        </form>
      )}

      {!loading && readings.length > 0 && (
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 h-72">
          <Bar
            data={chartData}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { position: 'top' } },
              scales: { y: { beginAtZero: true } },
            }}
          />
        </div>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="py-2.5 px-4 font-semibold">Station / Ward</th>
              <th className="py-2.5 px-4 font-semibold">AQI</th>
              <th className="py-2.5 px-4 font-semibold">PM2.5 / PM10</th>
              <th className="py-2.5 px-4 font-semibold">Noise</th>
              <th className="py-2.5 px-4 font-semibold">CO₂</th>
              <th className="py-2.5 px-4 font-semibold">Temp / Humidity</th>
              <th className="py-2.5 px-4 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {readings.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td className="py-2.5 px-4">
                  <p className="font-medium text-slate-900 dark:text-white">{r.stationName}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{r.ward}</p>
                </td>
                <td className="py-2.5 px-4 font-semibold tabular-nums text-slate-900 dark:text-white">{r.aqi}</td>
                <td className="py-2.5 px-4 tabular-nums text-slate-600 dark:text-slate-300">{r.pm25} / {r.pm10}</td>
                <td className="py-2.5 px-4 tabular-nums text-slate-600 dark:text-slate-300">{r.noiseDb} dB</td>
                <td className="py-2.5 px-4 tabular-nums text-slate-600 dark:text-slate-300">{r.co2Ppm} ppm</td>
                <td className="py-2.5 px-4 tabular-nums text-slate-600 dark:text-slate-300">{r.temperatureC}°C · {r.humidityPct}%</td>
                <td className="py-2.5 px-4 font-medium">
                  <span
                    className={
                      r.airStatus === 'good'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : r.airStatus === 'moderate'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-red-700 dark:text-red-400'
                    }
                  >
                    {humanizeLabel(r.airStatus)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// =====================================
// 3. PUBLIC FACILITY FINDER
// =====================================
interface FacilityRecord {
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
}

export function FacilitiesModule({ showMap = true }: { showMap?: boolean }) {
  const [items, setItems] = useState<FacilityRecord[]>([]);
  const [typeFilter, setTypeFilter] = useState('all');
  const [wardFilter, setWardFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (typeFilter !== 'all') params.set('type', typeFilter);
    if (wardFilter !== 'all') params.set('ward', wardFilter);
    if (search.trim()) params.set('search', search.trim());
    fetch(`/api/facilities?${params.toString()}`)
      .then((res) => res.json())
      .then((json) => {
        if (active) setItems(json.facilities ?? []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [typeFilter, wardFilter, search]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900 dark:text-white">Public Facility Finder</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Municipal directory of verified hospitals, parks, libraries, transit hubs, EV chargers, recycling points, and water ATMs.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search facility name or street..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
        >
          <option value="all">All Types</option>
          <option value="hospital">Hospitals</option>
          <option value="park">Parks</option>
          <option value="library">Libraries</option>
          <option value="transit_hub">Transit Hubs</option>
          <option value="ev_station">EV Stations</option>
          <option value="citizen_center">Citizen Centers</option>
          <option value="recycling_point">Recycling Points</option>
          <option value="water_atm">Water ATMs</option>
        </select>
        <select
          value={wardFilter}
          onChange={(e) => setWardFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
        >
          <option value="all">All Wards</option>
          {WARDS.map((w) => (
            <option key={w} value={w}>{w}</option>
          ))}
        </select>
      </div>

      {showMap && <CityMap heightClass="h-[320px]" defaultFacilities={true} />}

      {loading ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">Searching municipal directory...</p>
      ) : items.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">No facilities match your filter criteria.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((f) => (
            <div
              key={f.id}
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium text-teal-700 dark:text-teal-400">
                    {humanizeLabel(f.facilityType)} · {f.ward}
                  </p>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">{f.name}</h3>
                </div>
                <Landmark className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">{f.address}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Hours: {f.openingHours}</p>
              <div className="flex items-center justify-between text-[11px] pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="text-slate-600 dark:text-slate-300">{f.accessibility}</span>
                <span className="font-mono text-slate-500 dark:text-slate-400">{f.contactPhone}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// =====================================
// 4. DIGITAL CITIZEN SERVICE CENTER
// =====================================
interface ServiceRequest {
  id: number;
  requestCode: string;
  serviceType: string;
  title: string;
  applicantName: string;
  applicantEmail: string;
  ward: string;
  address: string;
  details: string;
  feeAmount: number;
  status: string;
  assignedOfficer: string;
  createdAt: string;
}

export function ServiceCenterModule({
  authFetch,
  isStaff,
  userEmail,
  userName,
}: {
  authFetch: AuthFetch;
  isStaff: boolean;
  userEmail: string;
  userName: string;
}) {
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    serviceType: 'birth_certificate',
    title: '',
    applicantName: userName || '',
    applicantEmail: userEmail || '',
    ward: WARDS[0],
    address: '',
    details: '',
    feeAmount: 10,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/service-center');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load service center.');
      setRequests(json.requests ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load requests.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await authFetch('/api/service-center', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Submission failed.');
      setShowForm(false);
      setForm({ ...form, title: '', address: '', details: '' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit service request.');
    }
  };

  const updateStatus = async (id: number, status: string) => {
    try {
      const res = await authFetch(`/api/service-center/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error('Unable to update status.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white">Digital Citizen Service Center</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Apply online for certificates, new water connections, property tax NOCs, trade licenses, and tree pruning permits.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B192C] dark:bg-blue-600 text-white text-xs font-medium whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          New Service Request
        </button>
      </div>

      {error && (
        <div className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-4 py-2.5">
          {error}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-1 md:grid-cols-2 gap-3"
        >
          <select
            value={form.serviceType}
            onChange={(e) => setForm({ ...form, serviceType: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
          >
            <option value="birth_certificate">Birth / Civic Certificate</option>
            <option value="water_connection">New Water Connection</option>
            <option value="property_tax_noc">Property Tax NOC</option>
            <option value="trade_license">Trade License</option>
            <option value="tree_pruning">Tree Pruning Permit</option>
            <option value="street_vendor_permit">Street Vendor Permit</option>
          </select>
          <input
            required
            placeholder="Request Title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
          />
          <input
            required
            placeholder="Applicant Name"
            value={form.applicantName}
            onChange={(e) => setForm({ ...form, applicantName: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
          />
          <input
            required
            type="email"
            placeholder="Applicant Email"
            value={form.applicantEmail}
            onChange={(e) => setForm({ ...form, applicantEmail: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
          />
          <select
            value={form.ward}
            onChange={(e) => setForm({ ...form, ward: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
          >
            {WARDS.map((w) => (
              <option key={w} value={w}>{w}</option>
            ))}
          </select>
          <input
            required
            placeholder="Service Address"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
          />
          <textarea
            required
            rows={2}
            placeholder="Application details and reference documents..."
            value={form.details}
            onChange={(e) => setForm({ ...form, details: e.target.value })}
            className="md:col-span-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
          />
          <div className="md:col-span-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-3 py-2 text-xs text-slate-600 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-600"
            >
              Submit Request
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">Loading service requests...</p>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Code</th>
                <th className="py-2.5 px-4 font-semibold">Service</th>
                <th className="py-2.5 px-4 font-semibold">Applicant</th>
                <th className="py-2.5 px-4 font-semibold">Ward</th>
                <th className="py-2.5 px-4 font-semibold">Fee</th>
                <th className="py-2.5 px-4 font-semibold">Status</th>
                {isStaff && <th className="py-2.5 px-4 font-semibold">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {requests.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-4 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">{r.requestCode}</td>
                  <td className="py-2.5 px-4">
                    <p className="font-medium text-slate-900 dark:text-white">{r.title}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{humanizeLabel(r.serviceType)}</p>
                  </td>
                  <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">{r.applicantName}</td>
                  <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">{r.ward}</td>
                  <td className="py-2.5 px-4 tabular-nums text-slate-700 dark:text-slate-300">{formatCurrency(r.feeAmount)}</td>
                  <td className="py-2.5 px-4 font-medium">
                    <span
                      className={
                        r.status === 'approved' || r.status === 'completed'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : r.status === 'rejected'
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-amber-700 dark:text-amber-400'
                      }
                    >
                      {humanizeLabel(r.status)}
                    </span>
                  </td>
                  {isStaff && (
                    <td className="py-2.5 px-4">
                      <select
                        value={r.status}
                        onChange={(e) => updateStatus(r.id, e.target.value)}
                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] text-slate-800 dark:text-slate-200"
                      >
                        <option value="submitted">Submitted</option>
                        <option value="under_review">Under Review</option>
                        <option value="approved">Approved</option>
                        <option value="completed">Completed</option>
                        <option value="rejected">Rejected</option>
                      </select>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// =====================================
// 5. DIGITAL DOCUMENT VAULT
// =====================================
interface VaultDocument {
  id: number;
  ownerEmail: string;
  title: string;
  docType: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  verificationStatus: string;
  notes: string;
  createdAt: string;
}

export function DocumentVaultModule({
  authFetch,
  isSignedIn,
  isStaff,
}: {
  authFetch: AuthFetch;
  isSignedIn: boolean;
  isStaff: boolean;
}) {
  const [docs, setDocs] = useState<VaultDocument[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [docType, setDocType] = useState('identity');
  const [file, setFile] = useState<{ name: string; type: string; size: number; dataUrl: string } | null>(null);
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    if (!isSignedIn) return;
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/documents');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load documents.');
      setDocs(json.documents ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load vault.');
    } finally {
      setLoading(false);
    }
  }, [authFetch, isSignedIn]);

  useEffect(() => {
    load();
  }, [load]);

  const onFilePick = (f: File | null) => {
    if (!f) return;
    if (f.size > 2_000_000) {
      setError('File exceeds 2 MB limit.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setFile({ name: f.name, type: f.type || 'application/octet-stream', size: f.size, dataUrl: String(reader.result) });
      if (!title) setTitle(f.name.replace(/\.[^.]+$/, ''));
    };
    reader.readAsDataURL(f);
  };

  const handleUpload = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Please select a PDF or image file first.');
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const res = await authFetch('/api/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          docType,
          fileName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          dataUrl: file.dataUrl,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Upload failed.');
      setTitle('');
      setFile(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const res = await authFetch(`/api/documents/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleVerify = async (id: number, status: 'verified' | 'rejected') => {
    try {
      const res = await authFetch(`/api/documents/${id}/verify`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ verificationStatus: status }),
      });
      if (!res.ok) throw new Error('Verification update failed.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    }
  };

  if (!isSignedIn) {
    return (
      <div className="p-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center space-y-2">
        <ShieldCheck className="w-8 h-8 text-blue-600 mx-auto" />
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Sign in to access Digital Document Vault</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Your personal municipal records, certificates, and receipts are protected per account.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900 dark:text-white">Digital Document Vault</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Securely store and verify municipal ID proofs, property tax receipts, certificates, and scheme documents (max 2 MB each).
        </p>
      </div>

      {error && (
        <div className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-4 py-2.5">
          {error}
        </div>
      )}

      <form
        onSubmit={handleUpload}
        className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-1 md:grid-cols-4 gap-3 items-center"
      >
        <input
          required
          placeholder="Document title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
        />
        <select
          value={docType}
          onChange={(e) => setDocType(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
        >
          <option value="identity">Identity Proof</option>
          <option value="address_proof">Address Proof</option>
          <option value="property_tax">Property Tax Receipt</option>
          <option value="certificate">Municipal Certificate</option>
          <option value="scheme_doc">Scheme Document</option>
          <option value="receipt">Payment Receipt</option>
          <option value="other">Other</option>
        </select>
        <label className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-600 text-xs text-slate-600 dark:text-slate-300 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 truncate">
          <Upload className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{file ? file.name : 'Choose PDF / Image'}</span>
          <input
            type="file"
            accept="application/pdf,image/*"
            className="hidden"
            onChange={(e) => onFilePick(e.target.files?.[0] ?? null)}
          />
        </label>
        <button
          type="submit"
          disabled={uploading}
          className="px-4 py-2 rounded-lg bg-[#0B192C] dark:bg-blue-600 text-white text-xs font-medium disabled:opacity-50"
        >
          {uploading ? 'Uploading...' : 'Save to Vault'}
        </button>
      </form>

      {loading ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">Loading documents...</p>
      ) : docs.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">No documents stored in your vault yet.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {docs.map((d) => (
            <div
              key={d.id}
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5 min-w-0">
                  <FileText className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">{d.title}</h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {humanizeLabel(d.docType)} · {(d.sizeBytes / 1024).toFixed(0)} KB
                    </p>
                  </div>
                </div>
                <span
                  className={`text-[11px] font-semibold shrink-0 ${
                    d.verificationStatus === 'verified'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : d.verificationStatus === 'rejected'
                        ? 'text-red-700 dark:text-red-400'
                        : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {humanizeLabel(d.verificationStatus)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                <a
                  href={d.dataUrl}
                  download={d.fileName}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </a>
                <div className="flex items-center gap-2">
                  {isStaff && d.verificationStatus !== 'verified' && (
                    <button
                      type="button"
                      onClick={() => handleVerify(d.id, 'verified')}
                      className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
                    >
                      Verify
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDelete(d.id)}
                    className="text-slate-400 hover:text-red-600"
                    title="Delete document"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// =====================================
// 6. QR-CODE PUBLIC COMPLAINT REGISTRATION
// =====================================
interface QrCheckpoint {
  id: number;
  code: string;
  label: string;
  ward: string;
  address: string;
  categoryHint: string;
  scansCount: number;
  complaintsCount: number;
}

export function QrCodesModule({
  authFetch,
  isStaff,
  onOpenComplaintWithQr,
}: {
  authFetch: AuthFetch;
  isStaff: boolean;
  onOpenComplaintWithQr: (cp: QrCheckpoint) => void;
}) {
  const [checkpoints, setCheckpoints] = useState<QrCheckpoint[]>([]);
  const [qrImages, setQrImages] = useState<Record<string, string>>({});
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ code: '', label: '', ward: WARDS[0], address: '', categoryHint: 'Waste Management' });
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/qr-checkpoints');
      const json = await res.json();
      const rows: QrCheckpoint[] = json.checkpoints ?? [];
      setCheckpoints(rows);
      const imgMap: Record<string, string> = {};
      for (const cp of rows) {
        const url = `${window.location.origin}/?qr=${encodeURIComponent(cp.code)}`;
        imgMap[cp.code] = await QRCode.toDataURL(url, { width: 180, margin: 1 });
      }
      setQrImages(imgMap);
    } catch {
      setError('Failed to load QR checkpoints.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCopy = (code: string) => {
    const url = `${window.location.origin}/?qr=${encodeURIComponent(code)}`;
    navigator.clipboard?.writeText(url);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1800);
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await authFetch('/api/qr-checkpoints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not create QR checkpoint.');
      setShowForm(false);
      setForm({ code: '', label: '', ward: WARDS[0], address: '', categoryHint: 'Waste Management' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Creation failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white">QR-Code Public Complaint Registration</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Printable ward checkpoint QR codes that pre-fill exact location and category details when scanned by citizens.
          </p>
        </div>
        {isStaff && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B192C] dark:bg-blue-600 text-white text-xs font-medium whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            New QR Checkpoint
          </button>
        )}
      </div>

      {error && (
        <div className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-4 py-2.5">
          {error}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-1 md:grid-cols-3 gap-3"
        >
          <input
            required
            placeholder="Code (e.g. QR-W2-PARK)"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
          />
          <input
            required
            placeholder="Checkpoint Label"
            value={form.label}
            onChange={(e) => setForm({ ...form, label: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
          />
          <select
            value={form.ward}
            onChange={(e) => setForm({ ...form, ward: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
          >
            {WARDS.map((w) => (
              <option key={w} value={w}>{w}</option>
            ))}
          </select>
          <input
            required
            placeholder="Exact Address / Landmark"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
          />
          <input
            required
            placeholder="Category Hint (e.g. Water Supply)"
            value={form.categoryHint}
            onChange={(e) => setForm({ ...form, categoryHint: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
          />
          <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-medium">
            Generate QR
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {checkpoints.map((cp) => (
          <div
            key={cp.id}
            className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col gap-4"
          >
            <div className="flex items-start gap-4">
              {qrImages[cp.code] ? (
                <img
                  src={qrImages[cp.code]}
                  alt={`QR Code ${cp.code}`}
                  className="qr-essential w-24 h-24 rounded-md border border-slate-200 bg-white p-1 shrink-0"
                />
              ) : (
                <div className="w-24 h-24 rounded-md border border-slate-200 flex items-center justify-center shrink-0">
                  <QrCode className="w-8 h-8 text-slate-400" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-mono font-semibold text-blue-700 dark:text-blue-400">{cp.code}</p>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">{cp.label}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{cp.ward}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{cp.categoryHint}</p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1.5 tabular-nums">
                  {cp.scansCount} scans · {cp.complaintsCount} reports
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => onOpenComplaintWithQr(cp)}
                className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-md bg-[#0B192C] dark:bg-blue-600 text-white text-[11px] font-medium whitespace-nowrap"
              >
                <ExternalLink className="w-3 h-3" />
                Test Report
              </button>
              <button
                type="button"
                onClick={() => handleCopy(cp.code)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-300"
              >
                <Copy className="w-3 h-3" />
                {copiedCode === cp.code ? 'Copied' : 'Link'}
              </button>
              {qrImages[cp.code] && (
                <a
                  href={qrImages[cp.code]}
                  download={`${cp.code}.png`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-300"
                >
                  <Download className="w-3 h-3" />
                  PNG
                </a>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// =====================================
// 7. PUBLIC TRANSPARENCY & OPEN DATA PORTAL
// =====================================
const OPEN_DATASETS = [
  { id: 'complaints', label: 'Anonymized Complaints Ledger', desc: 'Tracking IDs, wards, priorities, SLA status, and resolution timestamps (no personal PII).' },
  { id: 'departments', label: 'Municipal Departments & SLAs', desc: 'Official department codes, service categories, contact desks, and SLA commitments.' },
  { id: 'environment', label: 'Air Quality & Noise Telemetry', desc: 'Ward-level AQI, PM2.5, PM10, noise decibels, CO₂, temperature, and humidity.' },
  { id: 'budgets', label: 'Departmental Budgets', desc: 'Fiscal allocations, committed obligations, and utilized spending per department.' },
  { id: 'facilities', label: 'Public Facilities Directory', desc: 'Hospitals, libraries, parks, EV chargers, transit hubs, and water ATMs.' },
];

export function TransparencyModule() {
  const [selectedDataset, setSelectedDataset] = useState('complaints');
  const [records, setRecords] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/open-data/${selectedDataset}`)
      .then((res) => res.json())
      .then((json) => setRecords(json.records ?? []))
      .finally(() => setLoading(false));
  }, [selectedDataset]);

  const headers = records.length > 0 ? Object.keys(records[0]) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white">Public Transparency & Open Data Portal</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Inspect and download anonymized municipal datasets in CSV, JSON, Excel, or PDF formats.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/api/open-data/${selectedDataset}?format=csv`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </a>
          <a
            href={`/api/open-data/${selectedDataset}?format=json`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            <Database className="w-3.5 h-3.5" />
            JSON
          </a>
          <button
            type="button"
            onClick={() => exportRowsToExcel(records, `smartcity360-${selectedDataset}`)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            Excel
          </button>
          <button
            type="button"
            onClick={() =>
              exportTableToPdf(
                `SmartCity360 Open Data: ${humanizeLabel(selectedDataset)}`,
                headers,
                records.slice(0, 40).map((r) => headers.map((h) => String(r[h] ?? ''))),
                `smartcity360-${selectedDataset}.pdf`,
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B192C] dark:bg-blue-600 text-white text-xs font-medium"
          >
            PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
        {OPEN_DATASETS.map((ds) => (
          <button
            key={ds.id}
            type="button"
            onClick={() => setSelectedDataset(ds.id)}
            className={`text-left p-4 rounded-xl border transition-colors ${
              selectedDataset === ds.id
                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 dark:border-blue-500'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <p className="text-xs font-semibold text-slate-900 dark:text-white">{ds.label}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">{ds.desc}</p>
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        {loading ? (
          <p className="p-6 text-xs text-slate-500 dark:text-slate-400">Loading dataset preview...</p>
        ) : records.length === 0 ? (
          <p className="p-6 text-xs text-slate-500 dark:text-slate-400">No records in this dataset.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                {headers.map((h) => (
                  <th key={h} className="py-2.5 px-4 font-semibold whitespace-nowrap">{humanizeLabel(h)}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {records.slice(0, 25).map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  {headers.map((h) => (
                    <td key={h} className="py-2 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap max-w-[220px] truncate">
                      {String(row[h] ?? '—')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// =====================================
// 8. WARD-WISE PERFORMANCE ANALYTICS
// =====================================
interface WardMetric {
  ward: string;
  totalComplaints: number;
  resolvedComplaints: number;
  criticalComplaints: number;
  resolutionRate: number;
  avgAqi: number;
  parkingOccupancyPct: number;
  activeProjects: number;
  serviceRequests: number;
}

export function WardAnalyticsModule() {
  const [wards, setWards] = useState<WardMetric[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/analytics/wards')
      .then((res) => res.json())
      .then((json) => setWards(json.wards ?? []))
      .finally(() => setLoading(false));
  }, []);

  const chartData = {
    labels: wards.map((w) => w.ward.replace(/Ward \d+ - /, '')),
    datasets: [
      {
        label: 'Resolution Rate (%)',
        data: wards.map((w) => w.resolutionRate),
        backgroundColor: '#059669',
        borderRadius: 4,
      },
      {
        label: 'Avg AQI',
        data: wards.map((w) => w.avgAqi),
        backgroundColor: '#1d4ed8',
        borderRadius: 4,
      },
    ],
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white">Ward-Wise City Performance Analytics</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Side-by-side comparison of resolution rates, air quality, parking pressure, active infrastructure, and service requests.
          </p>
        </div>
        <button
          type="button"
          onClick={() => exportRowsToCsv(wards as unknown as Record<string, unknown>[], 'smartcity360-ward-performance')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      {!loading && wards.length > 0 && (
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 h-72">
          <Bar
            data={chartData}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { position: 'top' } },
              scales: { y: { beginAtZero: true } },
            }}
          />
        </div>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="py-2.5 px-4 font-semibold">Ward</th>
              <th className="py-2.5 px-4 font-semibold">Complaints</th>
              <th className="py-2.5 px-4 font-semibold">Resolution %</th>
              <th className="py-2.5 px-4 font-semibold">High/Critical</th>
              <th className="py-2.5 px-4 font-semibold">Avg AQI</th>
              <th className="py-2.5 px-4 font-semibold">Parking Load</th>
              <th className="py-2.5 px-4 font-semibold">Projects</th>
              <th className="py-2.5 px-4 font-semibold">Service Reqs</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {wards.map((w) => (
              <tr key={w.ward} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  {w.ward}
                </td>
                <td className="py-2.5 px-4 tabular-nums text-slate-700 dark:text-slate-300">
                  {w.resolvedComplaints}/{w.totalComplaints}
                </td>
                <td className="py-2.5 px-4 font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {w.resolutionRate}%
                </td>
                <td className="py-2.5 px-4 tabular-nums text-red-700 dark:text-red-400">{w.criticalComplaints}</td>
                <td className="py-2.5 px-4 tabular-nums text-slate-700 dark:text-slate-300">{w.avgAqi || '—'}</td>
                <td className="py-2.5 px-4 tabular-nums text-slate-700 dark:text-slate-300">{w.parkingOccupancyPct}%</td>
                <td className="py-2.5 px-4 tabular-nums text-slate-700 dark:text-slate-300">{w.activeProjects}</td>
                <td className="py-2.5 px-4 tabular-nums text-slate-700 dark:text-slate-300">{w.serviceRequests}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// =====================================
// 9. CONTRACTORS PANEL (Inside Finance / Infrastructure)
// =====================================
interface Contractor {
  id: number;
  licenseCode: string;
  name: string;
  specialty: string;
  contactEmail: string;
  contactPhone: string;
  activeProjects: number;
  completedProjects: number;
  onTimePercent: number;
  rating: number;
  status: string;
}

interface ContractorWorkOrder {
  id: number;
  orderCode: string;
  contractorId: number;
  contractorName: string;
  title: string;
  ward: string;
  budgetAllocated: number;
  dueDate: string;
  progressPercent: number;
  progressPhotoDataUrl: string | null;
  inspectionStatus: string;
  qualityScore: number | null;
  contractorRating: number | null;
  paymentStatus: string;
  status: string;
  inspectorNote: string | null;
}

export function ContractorsPanel({ authFetch, isStaff }: { authFetch: AuthFetch; isStaff: boolean }) {
  const [list, setList] = useState<Contractor[]>([]);
  const [workOrders, setWorkOrders] = useState<ContractorWorkOrder[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [showOrderForm, setShowOrderForm] = useState(false);
  const [form, setForm] = useState({
    licenseCode: '',
    name: '',
    specialty: '',
    contactEmail: '',
    contactPhone: '',
  });
  const [orderForm, setOrderForm] = useState({
    contractorId: 0,
    title: '',
    ward: WARDS[0],
    budgetAllocated: 45000,
    dueDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
  });
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [cRes, oRes] = await Promise.all([
      fetch('/api/contractors'),
      fetch('/api/contractors/work-orders'),
    ]);
    const cJson = await cRes.json();
    const oJson = await oRes.json();
    const contractorsList: Contractor[] = cJson.contractors ?? [];
    setList(contractorsList);
    setWorkOrders(oJson.workOrders ?? []);
    if (contractorsList.length > 0) {
      setOrderForm((prev) => (prev.contractorId ? prev : { ...prev, contractorId: contractorsList[0].id }));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await authFetch('/api/contractors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to register contractor.');
      setShowAdd(false);
      setForm({ licenseCode: '', name: '', specialty: '', contactEmail: '', contactPhone: '' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save contractor.');
    }
  };

  const handleAddOrder = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await authFetch('/api/contractors/work-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contractorId: Number(orderForm.contractorId),
          title: orderForm.title,
          ward: orderForm.ward,
          budgetAllocated: Number(orderForm.budgetAllocated),
          dueDate: orderForm.dueDate,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to issue work order.');
      setShowOrderForm(false);
      setOrderForm((prev) => ({ ...prev, title: '' }));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in to issue work orders.');
    }
  };

  const patchWorkOrder = async (id: number, payload: Record<string, unknown>) => {
    setError(null);
    try {
      const res = await authFetch(`/api/contractors/work-orders/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update work order.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in to update work order.');
    }
  };

  const uploadWorkOrderPhoto = (id: number, file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 1_800_000) {
      setError('Progress photo must be an image under 1.8 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void patchWorkOrder(id, { progressPhotoDataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-blue-700 dark:text-blue-400" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Registered Municipal Contractors</h3>
          </div>
          {isStaff && (
            <button
              type="button"
              onClick={() => setShowAdd((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B192C] dark:bg-blue-600 text-white text-xs font-medium"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Contractor
            </button>
          )}
        </div>
        {error && <p className="text-xs text-red-700 dark:text-red-400">{error}</p>}
        {showAdd && (
          <form onSubmit={handleAdd} className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            <input required placeholder="License Code" value={form.licenseCode} onChange={(e) => setForm({ ...form, licenseCode: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white" />
            <input required placeholder="Company Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white" />
            <input required placeholder="Specialty" value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white" />
            <input required type="email" placeholder="Contact Email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white" />
            <input required placeholder="Phone" value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white" />
            <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-medium">Save Contractor</button>
          </form>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2 px-3 font-semibold">License</th>
                <th className="py-2 px-3 font-semibold">Contractor</th>
                <th className="py-2 px-3 font-semibold">Specialty</th>
                <th className="py-2 px-3 font-semibold">Active / Done</th>
                <th className="py-2 px-3 font-semibold">On-Time %</th>
                <th className="py-2 px-3 font-semibold">Rating</th>
                <th className="py-2 px-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {list.map((c) => (
                <tr key={c.id}>
                  <td className="py-2 px-3 font-mono text-slate-600 dark:text-slate-300">{c.licenseCode}</td>
                  <td className="py-2 px-3 font-medium text-slate-900 dark:text-white">{c.name}</td>
                  <td className="py-2 px-3 text-slate-600 dark:text-slate-400">{c.specialty}</td>
                  <td className="py-2 px-3 tabular-nums text-slate-700 dark:text-slate-300">{c.activeProjects} / {c.completedProjects}</td>
                  <td className="py-2 px-3 tabular-nums text-emerald-700 dark:text-emerald-400">{c.onTimePercent}%</td>
                  <td className="py-2 px-3 tabular-nums text-slate-700 dark:text-slate-300">{c.rating.toFixed(1)}/5</td>
                  <td className="py-2 px-3 font-medium">{humanizeLabel(c.status)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Contractor Work Orders, Inspections &amp; Payments
            </h3>
          </div>
          {isStaff && list.length > 0 && (
            <button
              type="button"
              onClick={() => setShowOrderForm((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-medium"
            >
              <Plus className="w-3.5 h-3.5" />
              Issue Work Order
            </button>
          )}
        </div>

        {showOrderForm && (
          <form onSubmit={handleAddOrder} className="grid grid-cols-1 md:grid-cols-3 gap-2.5 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <select
              value={orderForm.contractorId}
              onChange={(e) => setOrderForm({ ...orderForm, contractorId: Number(e.target.value) })}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
            >
              {list.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <input
              required
              placeholder="Work Order Title"
              value={orderForm.title}
              onChange={(e) => setOrderForm({ ...orderForm, title: e.target.value })}
              className="md:col-span-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
            />
            <select
              value={orderForm.ward}
              onChange={(e) => setOrderForm({ ...orderForm, ward: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
            >
              {WARDS.map((w) => <option key={w} value={w}>{w}</option>)}
            </select>
            <input
              required
              type="number"
              min={1}
              placeholder="Allocated Budget ($)"
              value={orderForm.budgetAllocated}
              onChange={(e) => setOrderForm({ ...orderForm, budgetAllocated: Number(e.target.value) })}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
            />
            <div className="flex gap-2">
              <input
                required
                type="date"
                value={orderForm.dueDate}
                onChange={(e) => setOrderForm({ ...orderForm, dueDate: e.target.value })}
                className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              />
              <button type="submit" className="px-3.5 py-2 rounded-lg bg-emerald-700 text-white text-xs font-medium">Create</button>
            </div>
          </form>
        )}

        <div className="space-y-3">
          {workOrders.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">No contractor work orders issued yet.</p>
          ) : (
            workOrders.map((wo) => (
              <div key={wo.id} className="p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {wo.orderCode} · {wo.contractorName} · {wo.ward}
                    </p>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">{wo.title}</h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                      Budget: <strong className="font-mono">{formatCurrency(wo.budgetAllocated)}</strong> · Due: <span className="font-mono">{wo.dueDate}</span> · Progress: <strong className="font-mono">{wo.progressPercent}%</strong>
                    </p>
                  </div>
                  <div className="text-right text-xs space-y-0.5">
                    <p className={`font-semibold ${statusColorClasses(wo.inspectionStatus)}`}>
                      Inspection: {humanizeLabel(wo.inspectionStatus)}
                      {wo.qualityScore !== null ? ` (${wo.qualityScore}/100)` : ''}
                    </p>
                    <p className={`font-semibold ${statusColorClasses(wo.paymentStatus)}`}>
                      Payment: {humanizeLabel(wo.paymentStatus)}
                    </p>
                    {wo.contractorRating !== null && (
                      <p className="text-slate-600 dark:text-slate-300 font-mono">Rating: {Number(wo.contractorRating).toFixed(1)}/5</p>
                    )}
                  </div>
                </div>

                <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div className="h-full bg-[#1D4ED8]" style={{ width: `${Math.min(100, Math.max(0, wo.progressPercent))}%` }} />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    {wo.progressPhotoDataUrl && (
                      <img
                        src={wo.progressPhotoDataUrl}
                        alt={`Progress for ${wo.orderCode}`}
                        className="w-12 h-12 rounded-md object-cover border border-slate-200 dark:border-slate-700"
                      />
                    )}
                    {isStaff && (
                      <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-50">
                        <Upload className="w-3 h-3" />
                        {wo.progressPhotoDataUrl ? 'Replace Photo' : 'Upload Progress Photo'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => uploadWorkOrderPhoto(wo.id, e.target.files?.[0] ?? null)}
                        />
                      </label>
                    )}
                  </div>

                  {isStaff && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <select
                        aria-label={`Inspection status for ${wo.orderCode}`}
                        value={wo.inspectionStatus}
                        onChange={(e) =>
                          void patchWorkOrder(wo.id, {
                            inspectionStatus: e.target.value,
                            qualityScore: e.target.value === 'passed' ? 92 : e.target.value === 'failed' ? 54 : 75,
                          })
                        }
                        className="px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                      >
                        <option value="pending">Insp: Pending</option>
                        <option value="passed">Insp: Passed</option>
                        <option value="failed">Insp: Failed</option>
                      </select>
                      <select
                        aria-label={`Payment status for ${wo.orderCode}`}
                        value={wo.paymentStatus}
                        onChange={(e) => void patchWorkOrder(wo.id, { paymentStatus: e.target.value })}
                        className="px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                      >
                        <option value="pending">Pay: Pending</option>
                        <option value="partial">Pay: Partial</option>
                        <option value="paid">Pay: Paid</option>
                        <option value="held">Pay: Held</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          void patchWorkOrder(wo.id, {
                            progressPercent: Math.min(100, wo.progressPercent + 20),
                            status: wo.progressPercent + 20 >= 100 ? 'completed' : 'in_progress',
                            contractorRating: 4.5,
                          })
                        }
                        className="px-2.5 py-1 rounded bg-[#0B192C] dark:bg-blue-600 text-white font-medium"
                      >
                        +20% Progress
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

// =====================================
// 10. CITIZEN REWARDS LEADERBOARD
// =====================================
interface RewardLeader {
  rank: number;
  email: string;
  name: string;
  totalPoints: number;
  actions: number;
  tier: string;
}

interface RewardHistory {
  id: number;
  citizenName: string;
  points: number;
  description: string;
  createdAt: string;
}

export function RewardsLeaderboard() {
  const [leaders, setLeaders] = useState<RewardLeader[]>([]);
  const [history, setHistory] = useState<RewardHistory[]>([]);

  useEffect(() => {
    fetch('/api/rewards')
      .then((res) => res.json())
      .then((json) => {
        setLeaders(json.leaderboard ?? []);
        setHistory(json.history ?? []);
      });
  }, []);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Award className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Civic Engagement Rewards Leaderboard</h3>
        </div>
        {leaders.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">No civic reward points awarded yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {leaders.map((l) => (
              <div key={l.email} className="py-2.5 flex items-center justify-between text-xs">
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold flex items-center justify-center tabular-nums">
                    {l.rank}
                  </span>
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{l.name}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{l.tier} · {l.actions} civic actions</p>
                  </div>
                </div>
                <span className="font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">{l.totalPoints} pts</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <ClipboardList className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Recent Points Ledger</h3>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
          {history.map((h) => (
            <div key={h.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
              <div>
                <p className="font-medium text-slate-900 dark:text-white inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  {h.citizenName}
                </p>
                <p className="text-slate-500 dark:text-slate-400 mt-0.5">{h.description}</p>
              </div>
              <span className="font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                +{h.points}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
